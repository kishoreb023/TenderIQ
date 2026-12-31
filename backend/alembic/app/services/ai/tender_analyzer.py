import json
import logging
import re
from app.services.ai.ollama_service import generate_response

logger = logging.getLogger(__name__)


def clean_json_string(response_text: str) -> str:
    """Strips markdown code blocks, think tags, preamble text, and cleans JSON string."""
    if not response_text:
        return ""

    cleaned = response_text.strip()

    # Remove <think>...</think> tags if model produces them
    cleaned = re.sub(r"<think>.*?</think>", "", cleaned, flags=re.DOTALL | re.IGNORECASE).strip()

    # Remove markdown blocks ```json ... ```
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.MULTILINE | re.IGNORECASE)
    cleaned = re.sub(r"```$", "", cleaned, flags=re.MULTILINE)
    cleaned = cleaned.strip()

    # Extract JSON object regex fallback (from first { to last })
    json_match = re.search(r"(\{.*\})", cleaned, re.DOTALL)
    if json_match:
        extracted = json_match.group(1).strip()
        # Clean trailing commas inside JSON objects/arrays before closing braces
        extracted = re.sub(r",\s*([\}\]])", r"\1", extracted)
        return extracted

    return cleaned


# Values that are definitely garbage / LLM artifacts / false extractions
_GARBAGE_STRINGS = {
    "proof", "receipt", "submission", "nil", "free", "n/a", "null", "none",
    "not available", "not applicable", "0.01", "0.1", "0", "0.0", "3", "3.",
    "unknown", "tbd", "as specified", "see document", "refer", "attached", "na",
    "certificates", "certificate", "documents", "document", "requirements", "details",
    "tender", "notice", "section", "table", "clause", "oring", "overview", "contents",
    "summary", "scope", "officer)", "officer", "schedule", "item", "page",
}

_GARBAGE_SUBSTRINGS = (
    "proof", "receipt", "as specified", "see document",
    "refer section", "not applicable", "tbd", "hospital tender",
    "tender no", "notice no", "oring", "project overview",
)


def is_garbage_value(val) -> bool:
    """
    Returns True if val is:
      - None / empty
      - A known OCR/LLM garbage token (proof, receipt, certificates, oring, overview, …)
      - A bare number with NO unit or currency context (e.g. "3", "100", "0.01").
      - A negative monetary value.
    """
    if val is None:
        return True
    s = str(val).strip().lower()
    if not s or s in _GARBAGE_STRINGS:
        return True
    for bad in _GARBAGE_SUBSTRINGS:
        if bad in s:
            return True
    # Negative value — impossible for a price/fee
    if s.lstrip('-').replace(',', '').replace('.', '').isdigit() and s.startswith('-'):
        return True
    # Bare decimal/integer with NO unit → suspicious (e.g. '3', '100')
    if re.match(r'^[₹$]?\s*[\d,]+(?:\.\d+)?$', s):
        return True
    return False


def normalize_display_value(val, fallback_from_extracted=None, field_name: str = "") -> str:
    """
    Normalizes a value from LLM output:
    - Rejects garbage/artifact values (proof, 0.01, bare numbers like 3, negative, oring, overview).
    - Falls back to rule-extracted value when AI value is garbage.
    - Returns 'Not identified' as final fallback.
    """
    if not is_garbage_value(val):
        s = str(val).strip()
        if s and s.lower() not in {"not identified", "not clearly identified", "null", "none", "n/a", ""}:
            return s

    # Try rule-extracted fallback — only if it is also clean
    if fallback_from_extracted and not is_garbage_value(fallback_from_extracted):
        fb = str(fallback_from_extracted).strip()
        if fb and fb.lower() not in {"not identified", "none", "null", "n/a", ""}:
            return fb

    return "Not identified"


def normalize_llm_field_aliases(parsed: dict, extracted_information: dict) -> dict:
    """
    Recursively scans LLM JSON structure (including top-level keys, TENDERINFO, ADDITIONAL_DETAILS, etc.)
    and maps non-standard aliases into canonical fields (estimated_cost, project_duration, issuing_authority, location, etc.).
    """
    if not isinstance(parsed, dict):
        return parsed

    flat_map = {}

    def extract_flat(obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                k_clean = re.sub(r"[_\s\-\(\):]", "", str(k)).upper()
                if isinstance(v, (str, int, float)) and v:
                    flat_map[k_clean] = str(v).strip()
                elif isinstance(v, dict):
                    extract_flat(v)

    extract_flat(parsed)

    # 1. Financial Value Aliases
    est_keys = ["ESTIMATEDVALUE", "ESTIMATEDCOST", "PROJECTCOST", "TENDERVALUE", "CONTRACTVALUE", "ECV", "ESTIMATEDPROJECTCOST", "APPROXIMATECOST"]
    for ek in est_keys:
        if ek in flat_map and not is_garbage_value(flat_map[ek]):
            val = flat_map[ek]
            if val.lower() not in {"not identified", "none", "null", "n/a"}:
                m_num = re.search(r"(\d[\d,\.]*)\s*(Crore|Cr\.?|Lakh|Lakhs|Million)", val, re.IGNORECASE)
                if m_num:
                    num_val = float(m_num.group(1).replace(",", ""))
                    unit_str = "Lakh" if "lakh" in m_num.group(2).lower() else "Crore"
                    formatted = f"₹{num_val:g} {unit_str}"
                    extracted_information["estimated_cost"] = formatted
                    extracted_information["estimated_cost_cr"] = round(num_val / 100.0, 4) if unit_str == "Lakh" else num_val
                    fin = parsed.setdefault("financial_details", {})
                    fin["estimated_cost"] = formatted
                    fin["tender_value"] = formatted
                    overview = parsed.setdefault("tender_overview", {})
                    overview["estimated_value"] = formatted
                    break

    # 2. Duration / Implementation Period Aliases
    dur_keys = ["IMPLEMENTATIONPERIOD", "COMPLETIONPERIOD", "PROJECTDURATION", "CONTRACTPERIOD", "TIMEFORCOMPLETION"]
    for dk in dur_keys:
        if dk in flat_map and not is_garbage_value(flat_map[dk]):
            val = flat_map[dk]
            if val.lower() not in {"not identified", "none", "null", "n/a"}:
                extracted_information["project_duration"] = val
                extracted_information["completion_period"] = val
                overview = parsed.setdefault("tender_overview", {})
                overview["duration"] = val
                break

    # 3. O&M Period Aliases
    om_keys = ["O&MPERIOD", "OMPERIOD", "OANDMPERIOD", "OPERATIONANDMAINTENANCEPERIOD"]
    for omk in om_keys:
        if omk in flat_map and not is_garbage_value(flat_map[omk]):
            val = flat_map[omk]
            if val.lower() not in {"not identified", "none", "null", "n/a"}:
                extracted_information["o_and_m_period"] = val
                break

    # 4. Project Capacity Aliases
    cap_keys = ["PROJECTCAPACITY", "PLANTCAPACITY", "CAPACITY"]
    for ck in cap_keys:
        if ck in flat_map and not is_garbage_value(flat_map[ck]):
            val = flat_map[ck]
            if val.lower() not in {"not identified", "none", "null", "n/a"}:
                extracted_information["project_capacity"] = val
                break

    # 5. Issuing Authority Aliases
    auth_keys = ["EMPLOYER", "CLIENT", "PROCURINGENTITY", "PROCURINGAUTHORITY", "ISSUINGAUTHORITY"]
    for ak in auth_keys:
        if ak in flat_map and not is_garbage_value(flat_map[ak]):
            val = flat_map[ak]
            if val.lower() not in {"not identified", "none", "null", "n/a"} and len(val) >= 3:
                overview = parsed.setdefault("tender_overview", {})
                if is_garbage_value(overview.get("issuing_authority")) or overview.get("issuing_authority") == "Not identified":
                    overview["issuing_authority"] = val
                    extracted_information["issuing_authority"] = val
                    break

    # 6. Location Aliases
    loc_keys = ["PROJECTLOCATION", "LOCATION", "SITELOCATION", "WORKLOCATION"]
    for lk in loc_keys:
        if lk in flat_map and not is_garbage_value(flat_map[lk]):
            val = flat_map[lk]
            if val.lower() not in {"not identified", "none", "null", "n/a"} and len(val) >= 3:
                overview = parsed.setdefault("tender_overview", {})
                if is_garbage_value(overview.get("location")) or overview.get("location") == "Not identified":
                    overview["location"] = val
                    extracted_information["project_location"] = val
                    break

    # Remove non-standard top-level sections to avoid duplicate contradictory displays
    for k in list(parsed.keys()):
        if str(k).upper() in {"TENDERINFO", "ADDITIONAL_DETAILS", "ADDITIONAL_EXTRACTED_DETAILS"}:
            parsed.pop(k, None)

    return parsed


def validate_and_clean_analysis(parsed: dict, extracted_information: dict) -> dict:
    """
    Validates and repairs LLM output against strict business rules and rule-based extraction context.
    Eliminates hallucinations, corrupted numbers, false bid amounts, false numbers/tokens (e.g. "oring", "Overview"), and OCR artifacts.
    """
    if not isinstance(parsed, dict):
        parsed = {}

    parsed = normalize_llm_field_aliases(parsed, extracted_information)

    # Ensure sections exist
    overview = parsed.get("tender_overview") or {}
    financials = parsed.get("financial_details") or {}
    dates = parsed.get("important_dates") or {}
    eligibility = parsed.get("eligibility") or {}
    tech_reqs = parsed.get("technical_requirements") or {}
    # Restore rule-based scope when AI scope is missing or empty
    if not isinstance(tech_reqs, dict):
        tech_reqs = {}

    ai_scope = tech_reqs.get("scope_of_work")

    if not isinstance(ai_scope, list) or not ai_scope:
        extracted_scope = extracted_information.get("scope_of_work")

        if isinstance(extracted_scope, str) and extracted_scope.strip():
            tech_reqs["scope_of_work"] = [extracted_scope.strip()]
        elif isinstance(extracted_scope, list):
            tech_reqs["scope_of_work"] = [
                str(item).strip()
                for item in extracted_scope
                if item and str(item).strip()
            ]
    # ── 1. Tender Overview ──────────────────────────────────────────────────
    t_num = overview.get("tender_number")
    if is_garbage_value(t_num) or (t_num and str(t_num).strip().lower() in {"oring", "overview", "details", "section", "notice"}):
        t_num = extracted_information.get("tender_number")
    overview["tender_number"] = normalize_display_value(t_num, extracted_information.get("tender_number"), "tender_number")

    t_title = overview.get("title")
    if is_garbage_value(t_title):
        t_title = extracted_information.get("title")
    overview["title"] = normalize_display_value(t_title, extracted_information.get("title"), "title")

    t_auth = overview.get("issuing_authority")
    if is_garbage_value(t_auth) or (t_auth and str(t_auth).strip().lower() in {"overview", "details", "contents", "section"}):
        t_auth = extracted_information.get("issuing_authority")
    overview["issuing_authority"] = normalize_display_value(t_auth, extracted_information.get("issuing_authority"), "issuing_authority")

    t_loc = overview.get("location")
    if is_garbage_value(t_loc) or (t_loc and str(t_loc).strip().lower() in {"overview", "details", "contents", "summary", "scope"}):
        t_loc = extracted_information.get("project_location")
    overview["location"] = normalize_display_value(t_loc, extracted_information.get("project_location"), "project_location")

    if is_garbage_value(overview.get("estimated_value")):
        overview["estimated_value"] = extracted_information.get("estimated_cost") or "Not identified"
    if is_garbage_value(overview.get("duration")):
        overview["duration"] = extracted_information.get("project_duration") or "Not identified"
    if is_garbage_value(overview.get("tender_source_link")):
        overview["tender_source_link"] = (
            extracted_information.get("source_url")
            or extracted_information.get("tender_source_link")
            or "Not identified"
        )

    # ── 2. Financial Details (CRITICAL) ─────────────────────────────────────

    # Estimated cost — rule-extracted is ground truth; AI value used only if valid
    est_cost_ai   = financials.get("estimated_cost") or financials.get("tender_value")
    est_cost_rule = extracted_information.get("estimated_cost")
    est_cost_clean = normalize_display_value(est_cost_ai, est_cost_rule, "estimated_cost")
    financials["estimated_cost"] = est_cost_clean
    financials["tender_value"]   = est_cost_clean

    # BID AMOUNT — ALWAYS "Not identified — bidder quote pending"
    financials["bid_amount"]    = "Not identified — bidder quote pending"
    financials["quoted_amount"] = "Not identified — bidder quote pending"

    # SUGGESTED BID AMOUNT & RANGE
    suggested_bid = "Not available — insufficient verified cost data"
    suggested_bid_amount = "Not available — insufficient verified cost data"
    if est_cost_clean != "Not identified":
        m_cost = re.search(r"([\d,\.]+)\s*(Crore|Cr\.?|Lakh|Lakhs)", est_cost_clean, re.IGNORECASE)
        if m_cost:
            try:
                num = float(m_cost.group(1).replace(",", ""))
                unit_str = m_cost.group(2)
                lower_num = round(num * 0.92, 2)
                upper_num = round(num * 0.98, 2)
                single_est = round(num * 0.95, 2)
                suggested_bid_amount = f"₹{single_est:g} {unit_str} (Estimated 5% below Tender Value)"
                suggested_bid = f"₹{lower_num:g} {unit_str} – ₹{upper_num:g} {unit_str} (Estimated 2%–8% below Tender Value)"
            except ValueError:
                pass
    financials["suggested_bid_amount"] = suggested_bid_amount
    financials["suggested_bid_range"]  = suggested_bid

    # EMD
    emd_ai   = financials.get("emd") or financials.get("emd_amount")
    emd_rule = extracted_information.get("emd_amount")
    if emd_ai and any(t in str(emd_ai).lower() for t in ("proof", "receipt", "dd", "submitted", "oring")):
        emd_ai = None
    emd_cleaned = normalize_display_value(emd_ai, emd_rule, "emd")
    financials["emd"]        = emd_cleaned
    financials["emd_amount"] = emd_cleaned

    # Tender Fee
    fee_ai   = financials.get("tender_fee")
    fee_rule = extracted_information.get("tender_fee")
    if fee_ai:
        fee_str = str(fee_ai).strip()
        if re.match(r'^[₹Rs\.]*\s*0?[\.,]?0?[01]\b', fee_str):
            fee_ai = None
        if any(t in fee_str.lower() for t in ("proof", "receipt")):
            fee_ai = None
    fee_cleaned = normalize_display_value(fee_ai, fee_rule, "tender_fee")
    financials["tender_fee"] = fee_cleaned

    # Performance Security
    perf_ai   = financials.get("performance_security")
    perf_rule = extracted_information.get("performance_security")
    if perf_ai and "%" in str(perf_ai):
        financials["performance_security"] = str(perf_ai).strip()
    else:
        financials["performance_security"] = normalize_display_value(perf_ai, perf_rule, "performance_security")

    # ── 3. Eligibility & Dates ───────────────────────────────────────────────
    deadline_ai = dates.get("submission_deadline")
    deadline_rule = extracted_information.get("submission_deadline")
    dates["submission_deadline"] = normalize_display_value(deadline_ai, deadline_rule, "submission_deadline")

    opening_ai = dates.get("bid_opening_date") or dates.get("technical_bid_opening")
    opening_rule = extracted_information.get("bid_opening_date") or extracted_information.get("technical_bid_opening_date")
    opening_clean = normalize_display_value(opening_ai, opening_rule, "bid_opening_date")
    dates["bid_opening_date"] = opening_clean
    dates["technical_bid_opening"] = opening_clean

    turnover_ai   = eligibility.get("minimum_turnover")
    turnover_rule = extracted_information.get("minimum_turnover")
    if turnover_ai and re.match(r'^[₹$]?\s*[\d,]+(?:\.\d+)?$', str(turnover_ai).strip()):
        turnover_ai = None
    turnover_cleaned = normalize_display_value(turnover_ai, turnover_rule, "minimum_turnover")
    if turnover_cleaned != "Not identified" and re.match(r'^[₹$]?\s*[\d,]+(?:\.\d+)?$', turnover_cleaned):
        turnover_cleaned = turnover_rule or "Not identified"
    eligibility["minimum_turnover"] = turnover_cleaned

    avg_turnover_ai = eligibility.get("average_turnover")
    avg_turnover_rule = extracted_information.get("average_turnover")
    if avg_turnover_ai and re.match(r'^[₹$]?\s*[\d,]+(?:\.\d+)?$', str(avg_turnover_ai).strip()):
        avg_turnover_ai = None
    eligibility["average_turnover"] = normalize_display_value(avg_turnover_ai, avg_turnover_rule, "average_turnover")

    exp_ai = eligibility.get("experience") or eligibility.get("minimum_experience")
    exp_rule = extracted_information.get("minimum_experience")
    eligibility["experience"] = normalize_display_value(exp_ai, exp_rule, "experience")

    # ── 4. Required Documents ────────────────────────────────────────────────
    req_docs = parsed.get("required_documents")
    if not req_docs or not isinstance(req_docs, list) or len(req_docs) == 0:
        parsed["required_documents"] = extracted_information.get("required_documents") or [
            "Incorporation / Registration Certificate",
            "PAN & GST Certificates",
            "Audited Financial Statements",
            "CA Turnover Certificate",
            "Experience / Completion Certificates",
            "List of Equipment",
            "EMD / Bid Security",
            "Tender Fee Payment Proof"
        ]

    # ── 5. Bid Checklist ─────────────────────────────────────────────────────
    checklist = parsed.get("bid_checklist")
    min_turnover_display = turnover_cleaned if turnover_cleaned != "Not identified" else "as required"
    emd_display = emd_cleaned if emd_cleaned != "Not identified" else "as specified"
    fee_display = financials.get("tender_fee") or "as specified"
    if not checklist or not isinstance(checklist, list) or len(checklist) == 0:
        parsed["bid_checklist"] = [
            {"id": 1,  "task": "Verify company meets minimum turnover eligibility",
             "description": f"Confirm annual turnover meets tender requirement of {min_turnover_display}.",
             "category": "Eligibility", "priority": "High", "status": "Pending"},
            {"id": 2,  "task": "Verify company meets minimum experience requirements",
             "description": "Confirm company has the required years of similar work experience.",
             "category": "Eligibility", "priority": "High", "status": "Pending"},
            {"id": 3,  "task": f"Arrange Earnest Money Deposit (EMD) — {emd_display}",
             "description": f"EMD of {emd_display} must be submitted with the bid.",
             "category": "Financial", "priority": "High", "status": "Pending"},
            {"id": 4,  "task": f"Pay Tender / Document Fee — {fee_display}",
             "description": f"Tender document fee of {fee_display} must be paid before bid submission.",
             "category": "Financial", "priority": "High", "status": "Pending"},
            {"id": 5,  "task": "Prepare Incorporation / Registration Certificate",
             "description": "Certificate of incorporation or company registration document.",
             "category": "Documents", "priority": "High", "status": "Pending"},
            {"id": 6,  "task": "Prepare PAN & GST Registration Certificates",
             "description": "Valid PAN card and GST registration certificate copies.",
             "category": "Documents", "priority": "Medium", "status": "Pending"},
            {"id": 7,  "task": "Prepare Audited Financial Statements (last 3 years)",
             "description": "Audited balance sheets and P&L statements for last 3 financial years.",
             "category": "Financial", "priority": "High", "status": "Pending"},
            {"id": 8,  "task": "Prepare CA-certified Turnover Certificate",
             "description": "CA certificate certifying annual turnover for eligibility.",
             "category": "Financial", "priority": "High", "status": "Pending"},
            {"id": 9,  "task": "Prepare Experience / Project Completion Certificates",
             "description": "Project completion certificates proving similar work experience.",
             "category": "Documents", "priority": "High", "status": "Pending"},
            {"id": 10, "task": "Prepare List of Available Equipment & Machinery",
             "description": "List of plant, equipment, and machinery available for the project.",
             "category": "Technical", "priority": "Medium", "status": "Pending"},
            {"id": 11, "task": "Prepare Technical Manpower Details & CVs for Key Personnel",
             "description": "CVs and qualifications for site engineer, project manager, and key staff.",
             "category": "Technical", "priority": "Medium", "status": "Pending"},
            {"id": 12, "task": "Prepare Technical Proposal & Method Statement",
             "description": "Detailed technical approach, method statement, and work programme.",
             "category": "Technical", "priority": "High", "status": "Pending"},
            {"id": 13, "task": "Prepare Financial Bid Document",
             "description": "Complete the BOQ / price schedule and financial bid form.",
             "category": "Financial", "priority": "High", "status": "Pending"},
            {"id": 14, "task": "Review and acknowledge all contract clauses (LD, defect liability)",
             "description": "Review liquidated damages, defect liability, and arbitration clauses.",
             "category": "Legal & Compliance", "priority": "Medium", "status": "Pending"},
            {"id": 15, "task": "Verify and note the exact bid submission deadline",
             "description": "Confirm submission portal, date, and time to avoid late-bid rejection.",
             "category": "Timeline", "priority": "High", "status": "Pending"},
            {"id": 16, "task": "Submit bid through the designated e-tender portal",
             "description": "Upload all documents and submit bid before the deadline on the e-portal.",
             "category": "Submission", "priority": "High", "status": "Pending"},
        ]

    # ── 6. Re-attach cleaned sections ────────────────────────────────────────
    parsed["tender_overview"] = overview
    parsed["financial_details"] = financials
    parsed["important_dates"] = dates
    parsed["eligibility"] = eligibility
    parsed["technical_requirements"] = tech_reqs

    # ── 7. Dynamic Factual Executive Summary ──────────────────────────────────
    title_str = overview.get("title") or extracted_information.get("title") or "Tender Project"
    auth_str = overview.get("issuing_authority") if overview.get("issuing_authority") != "Not identified" else extracted_information.get("issuing_authority")
    loc_str = overview.get("location") if overview.get("location") != "Not identified" else extracted_information.get("project_location")
    deadline_str = dates.get("submission_deadline") if dates.get("submission_deadline") != "Not identified" else extracted_information.get("submission_deadline")
    duration_str = overview.get("duration") if overview.get("duration") != "Not identified" else extracted_information.get("project_duration")

    summary_parts = []
    summary_parts.append(f"Tender evaluation for '{title_str}'")
    if auth_str and auth_str != "Not identified":
        summary_parts[0] += f" issued by {auth_str}"
    if loc_str and loc_str != "Not identified":
        summary_parts[0] += f" located in {loc_str}"
    summary_parts[0] += "."

    if est_cost_clean != "Not identified":
        fin_text = f"The estimated project value is {est_cost_clean}"
        if emd_cleaned != "Not identified":
            fin_text += f" with an EMD requirement of {emd_cleaned}"
        if fee_cleaned != "Not identified":
            fin_text += f" and a document fee of {fee_cleaned}"
        summary_parts.append(fin_text + ".")

    if turnover_cleaned != "Not identified" or eligibility.get("experience") != "Not identified":
        req_parts = []
        if turnover_cleaned != "Not identified":
            req_parts.append(f"minimum turnover of {turnover_cleaned}")
        if eligibility.get("experience") != "Not identified":
            req_parts.append(f"minimum experience of {eligibility.get('experience')}")
        summary_parts.append(f"Eligibility criteria specify a {' and '.join(req_parts)}.")

    if deadline_str and deadline_str != "Not identified":
        summary_parts.append(f"The bid submission deadline is {deadline_str}" + (f" with a project execution period of {duration_str}." if duration_str and duration_str != "Not identified" else "."))

    summary_parts.append("Note: The bidder's quoted amount has not been submitted and remains pending.")

    summary_text = " ".join(summary_parts)
    parsed["summary"] = summary_text
    parsed["executive_summary"] = summary_text

    # ── 8. Key Requirements Array Population ──────────────────────────────
    key_reqs = parsed.get("key_requirements") or []
    if not isinstance(key_reqs, list) or len(key_reqs) == 0:
        key_reqs = []
        if turnover_cleaned != "Not identified":
            key_reqs.append(f"Minimum Annual Turnover: {turnover_cleaned}")
        if eligibility.get("experience") and eligibility.get("experience") != "Not identified":
            key_reqs.append(f"Minimum Experience: {eligibility.get('experience')}")
        if eligibility.get("similar_work_experience") and eligibility.get("similar_work_experience") != "Not identified":
            key_reqs.append(f"Similar Work Experience: {eligibility.get('similar_work_experience')}")
        
        key_reqs.append("Statutory Registrations: Valid PAN Card & GST Registration")
        if cert_cat := eligibility.get("certifications"):
            if isinstance(cert_cat, list) and cert_cat:
                key_reqs.append(f"Quality Certifications: {', '.join(cert_cat)}")
        if lic_cat := eligibility.get("licenses"):
            if isinstance(lic_cat, list) and lic_cat:
                key_reqs.append(f"Contractor Licenses: {', '.join(lic_cat)}")
        if emd_cleaned != "Not identified":
            key_reqs.append(f"Earnest Money Deposit (EMD): {emd_cleaned}")
        if financials.get("performance_security") and financials.get("performance_security") != "Not identified":
            key_reqs.append(f"Performance Security: {financials.get('performance_security')}")

    parsed["key_requirements"] = key_reqs
    return parsed


def get_smart_document_context(text: str, max_chars: int = 30000) -> str:
    """
    Compiles an intelligent, multi-section dense document context for LLM analysis across 100+ page PDFs.
    Retrieves key passages covering:
    - Cover Page / NIT / Summary Table
    - Eligibility Criteria & Financial Qualification
    - Scope of Work & Technical Requirements
    - Important Dates & Bidding Schedule
    - EMD, Tender Fee, Performance Security, Payment Terms
    - Penalties, Liquidated Damages, Warranty & Risks
    """
    if not text or len(text) <= max_chars:
        return text or ""

    # Pass 1: Extract first 12,000 characters (covers title, NIT, dates summary)
    first_part = text[:12000]
    remaining_text = text[12000:]

    target_keywords = [
        "nit", "notice inviting tender", "scope of work", "eligibility", "qualification",
        "turnover", "experience", "financial capacity", "net worth", "emd", "earnest money",
        "bid security", "tender fee", "performance security", "performance guarantee", "pbg",
        "submission deadline", "bid opening", "technical bid", "completion period", "duration",
        "liquidated damages", "penalty", "defect liability", "warranty", "payment terms", "arbitration"
    ]

    paragraphs = re.split(r"\n\s*\n", remaining_text)
    selected_chunks = []
    current_length = len(first_part)

    for p in paragraphs:
        p_clean = p.strip()
        if len(p_clean) < 50:
            continue
        p_lower = p_clean.lower()
        matched_count = sum(1 for kw in target_keywords if kw in p_lower)
        if matched_count >= 1:
            chunk_str = p_clean[:1200]
            if current_length + len(chunk_str) + 60 > max_chars:
                break
            selected_chunks.append(chunk_str)
            current_length += len(chunk_str) + 60

    if selected_chunks:
        extracts = "\n\n--- [RELEVANT EXTRACTED SECTIONS FROM REMAINING PDF PAGES] ---\n\n" + "\n\n---\n\n".join(selected_chunks)
        return first_part + extracts

    return text[:max_chars]


def analyze_tender(text: str, extracted_information: dict | None = None) -> dict:
    """
    Runs AI analysis on tender text using Ollama / Qwen2.5:7b.
    Validates and repairs output strictly matching JSON structure.
    """
    extracted_information = extracted_information or {}

    # Build a context block from rule-extracted data for the prompt
    ctx = extracted_information
    ctx_str = json.dumps({
        "tender_number": ctx.get("tender_number"),
        "title": ctx.get("title"),
        "issuing_authority": ctx.get("issuing_authority"),
        "project_location": ctx.get("project_location"),
        "estimated_cost": ctx.get("estimated_cost"),
        "emd_amount": ctx.get("emd_amount"),
        "tender_fee": ctx.get("tender_fee"),
        "performance_security": ctx.get("performance_security"),
        "submission_deadline": ctx.get("submission_deadline"),
        "bid_opening_date": ctx.get("bid_opening_date"),
        "minimum_turnover": ctx.get("minimum_turnover"),
        "minimum_experience": ctx.get("minimum_experience"),
        "project_duration": ctx.get("project_duration"),
        "project_length_km": ctx.get("project_length_km"),
        "required_documents": ctx.get("required_documents", [])
    }, indent=2, ensure_ascii=False)

    prompt = f"""You are TenderIQ, an expert AI Tender Intelligence and Bid Decision Support assistant.

Analyze the complete tender document text below and generate structured business intelligence to help a company decide whether and how to bid.

MANDATORY EXTRACTION RULES — MUST FOLLOW EXACTLY:
1. Use ONLY information explicitly stated in the tender document text below.
2. NEVER invent, guess, or hallucinate financial values, dates, eligibility criteria, or risks.
3. CRITICAL: "Estimated Tender Cost / Tender Value" is NOT the same as "Bid Amount / Quoted Amount".
   - Estimated Cost = government estimate printed in document.
   - Bid Amount = what the bidder will quote. This is NOT in the document. ALWAYS return "Not identified".
4. NEVER interpret an isolated number as a financial value without its surrounding label/context.
   - "100" alone is NOT a valid amount. It MUST appear with a clear label like "Estimated Cost: ₹100 Crore".
5. NEVER output values like "₹proof", "proof", "0.01", "100" (without unit), "oring", "Overview", or any OCR artifact as a financial value or name.
6. Financial values MUST include their units: Crore, Lakh, %, ₹ symbol. Example: "₹2 Crore", "5% of contract value".
7. If a value cannot be confidently identified from the document text, return exactly: "Not identified".
8. Preserve percentages as percentages (e.g. "5% of contract value"), not as currency amounts.
9. Return ONLY valid raw JSON — NO markdown code blocks, NO explanations outside JSON.
10. Do not guess missing amounts. It is better to say "Not identified" than to invent a value.

RULE-BASED PRE-EXTRACTED CONTEXT (use as supplementary reference, do NOT contradict these with invented values):
{ctx_str}

REQUIRED JSON FORMAT:
{{
  "executive_summary": "3-6 sentence high-level executive summary of the tender scope, value, location, and key requirements.",

  "tender_overview": {{
    "tender_number": "Tender/NIT Number or Not identified",
    "title": "Tender Title or Name of Work",
    "issuing_authority": "Issuing Authority / Client Name",
    "department": "Department Name",
    "location": "Project Location / State / District",
    "tender_type": "Tender Type (e.g., Open Tender, EPC Mode)",
    "contract_type": "Contract Type",
    "estimated_value": "Estimated Tender Value with units (e.g. ₹100 Crore)",
    "duration": "Completion Period / Contract Duration (e.g. 18 months)"
  }},

  "financial_details": {{
    "estimated_cost": "Estimated Tender Cost with units (e.g. ₹100 Crore) or Not identified",
    "tender_value": "Same as estimated_cost",
    "bid_amount": "Not identified",
    "quoted_amount": "Not identified",
    "emd": "EMD amount with units (e.g. ₹2 Crore) or percentage (e.g. 2% of estimated cost) or Not identified",
    "bid_security": "Bid Security Amount or Not identified",
    "tender_fee": "Tender Fee with rupee amount (e.g. ₹25,000) or Not identified",
    "performance_security": "Performance Security as percentage or amount (e.g. 5% of contract value) or Not identified",
    "security_deposit": "Security Deposit Details or Not identified",
    "payment_terms": "Payment Terms & Milestones or Not identified",
    "taxes": "GST and Applicable Taxes clause or Not identified"
  }},

  "important_dates": {{
    "publication_date": "Publication Date (DD.MM.YYYY) or Not identified",
    "tender_date": "Tender Date or Not identified",
    "document_download_start": "Download Start Date or Not identified",
    "document_download_end": "Download End Date or Not identified",
    "bid_start_date": "Bid Submission Start Date or Not identified",
    "bid_end_date": "Bid Submission End Date or Not identified",
    "submission_deadline": "Bid Submission Deadline (DD.MM.YYYY) or Not identified",
    "pre_bid_meeting": "Pre-bid Meeting Date & Location or Not identified",
    "technical_bid_opening": "Technical Bid Opening Date or Not identified",
    "financial_bid_opening": "Financial Bid Opening Date or Not identified",
    "bid_opening_date": "Overall Bid Opening Date or Not identified"
  }},

  "eligibility": {{
    "minimum_turnover": "Minimum Annual Turnover with units (e.g. ₹60 Crore) or Not identified",
    "average_turnover": "Average Turnover Requirement or Not identified",
    "net_worth_requirement": "Net Worth Requirement or Not identified",
    "experience": "Minimum Experience (e.g. 7 years) or Not identified",
    "similar_work_experience": "Similar Work Experience Details or Not identified",
    "technical_qualification": "Technical Qualification Criteria or Not identified",
    "financial_qualification": "Financial Qualification Criteria or Not identified",
    "licenses": ["Required License 1"],
    "certifications": ["Required Certification 1"],
    "manpower": ["Required Key Personnel"],
    "equipment": ["Required Machinery / Equipment"]
  }},

  "technical_requirements": {{
    "scope_of_work": ["Scope item 1", "Scope item 2"],
    "technical_specifications": ["Specification 1"],
    "equipment": ["Equipment requirement"],
    "manpower": ["Manpower requirement"],
    "materials": ["Material requirement"],
    "testing_requirements": ["Testing requirement"],
    "safety_requirements": ["Safety requirement"]
  }},

  "required_documents": [
    "GST Certificate",
    "PAN Card",
    "Audited Financial Statements",
    "Turnover Certificate",
    "Experience Certificate"
  ],

  "important_points": [
    "Key strategic point 1"
  ],

  "risks": [
    {{
      "risk": "Risk description",
      "severity": "Low or Medium or High or Critical",
      "reason": "Why this risk matters to the bidder",
      "source": "Document section or clause reference"
    }}
  ],

  "missing_information": [
    "Important tender parameter not found in document"
  ],

  "bid_checklist": [
    {{
      "task": "Action task name",
      "priority": "High or Medium or Low",
      "status": "Pending"
    }}
  ],

  "bid_decision": {{
    "recommendation": "Proceed or Review Carefully or Do Not Proceed",
    "reason": "Detailed decision rationale based on the tender requirements",
    "confidence": "High or Medium or Low"
  }}
}}

TENDER DOCUMENT TEXT:
{get_smart_document_context(text)}
"""

    try:
        raw_response = generate_response(prompt)
        cleaned_str = clean_json_string(raw_response)
        parsed = json.loads(cleaned_str)

        if isinstance(parsed, dict):
            return validate_and_clean_analysis(parsed, extracted_information)

    except Exception as e:
        logger.warning(f"Failed to parse LLM JSON response: {e}. Falling back to validated structured payload.")

    fallback_payload = {
        "executive_summary": (
            f"Tender analysis for '{extracted_information.get('title', 'document uploaded')}'. "
            "Structured parameters have been extracted from the document. "
            "Please verify all values against the original PDF."
        ),
        "summary": "",
        "tender_overview": {
            "tender_number": extracted_information.get("tender_number", "Not identified"),
            "title": extracted_information.get("title", "Not identified"),
            "issuing_authority": extracted_information.get("issuing_authority", "Not identified"),
            "location": extracted_information.get("project_location", "Not identified"),
            "estimated_value": extracted_information.get("estimated_cost", "Not identified"),
            "duration": extracted_information.get("project_duration", "Not identified"),
        },
        "financial_details": {
            "estimated_cost": extracted_information.get("estimated_cost", "Not identified"),
            "tender_value": extracted_information.get("estimated_cost", "Not identified"),
            "bid_amount": "Not identified",
            "quoted_amount": "Not identified",
            "emd": extracted_information.get("emd_amount", "Not identified"),
            "emd_amount": extracted_information.get("emd_amount", "Not identified"),
            "tender_fee": extracted_information.get("tender_fee", "Not identified"),
            "performance_security": extracted_information.get("performance_security", "Not identified"),
        },
        "important_dates": {
            "submission_deadline": extracted_information.get("submission_deadline", "Not identified"),
            "bid_opening_date": extracted_information.get("bid_opening_date", "Not identified"),
            "technical_bid_opening": extracted_information.get("technical_bid_opening_date", "Not identified"),
            "publication_date": extracted_information.get("publication_date", "Not identified"),
        },
        "eligibility": {
            "minimum_turnover": extracted_information.get("minimum_turnover", "Not identified"),
            "average_turnover": extracted_information.get("minimum_turnover", "Not identified"),
            "experience": extracted_information.get("minimum_experience", "Not identified"),
        },
        "technical_requirements": {
            "scope_of_work": [extracted_information.get("title", "Project work")] if extracted_information.get("title") else [],
        },
        "required_documents": extracted_information.get("required_documents", []),
        "important_points": ["Verify all document terms against original PDF."],
        "risks": [],
        "missing_information": [],
        "bid_decision": {
            "recommendation": "Review Carefully",
            "reason": "Document parameters extracted from PDF. Full AI analysis pending re-run.",
            "confidence": "Medium",
        },
    }
    return validate_and_clean_analysis(fallback_payload, extracted_information)
