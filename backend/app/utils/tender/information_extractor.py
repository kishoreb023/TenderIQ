import re
import logging
from typing import Any, Dict, Optional
from app.schemas.canonical_fact_store import (
    CanonicalTenderStore,
    CanonicalTenderFact,
    FactStatus,
    ExtractionMethod,
)

logger = logging.getLogger(__name__)




# ---------------------------------------------------------------------------
# Helper utilities
# ---------------------------------------------------------------------------

def find_page_for_text(pages: list[dict] | None, search_str: str | None) -> int | None:
    """Find 1-indexed page number containing the search string."""
    if not pages or not search_str:
        return None
    search_clean = re.sub(r"\s+", " ", search_str.strip().lower())[:60]
    for p in pages:
        p_clean = re.sub(r"\s+", " ", p.get("text", "").lower())
        if search_clean in p_clean:
            return p.get("page")
    return None


def clean_currency_str(val: str) -> str:
    """Standardise currency symbols: Rs., Rs, INR, ■, ¹ → ₹"""
    if not val:
        return ""
    val = str(val).strip()
    val = val.replace("¹", "₹")
    val = re.sub(r"^[■\$¹]|^(?:Rs\.?|INR)\s*", "₹", val, flags=re.IGNORECASE)
    return val


# ---------------------------------------------------------------------------
# STRICT value guard & false value rejection
# ---------------------------------------------------------------------------

_SUSPICIOUS_SUBSTRINGS_ALWAYS = (
    "proof", "receipt", "refer section", "as specified", "see document",
    "hospital tender no", "notice no", "oring", "sponsoring", "officer)",
    "dashboard", "workspace", "compare", "upload", "profile", "settings",
)

_SUSPICIOUS_SUBSTRINGS_WORD = (
    "attached", "unknown", "tbd", "nil", "oring",
    "free", "n/a", "not applicable", "na",
    "dashboard", "workspace", "profile", "settings", "compare", "upload",
)

_TRASH_EXACT = {
    "none", "null", "n/a", "nil", "free", "0", "0.0", "0.01", "0.1", "3", "3.",
    "not identified", "not clearly identified", "oring",
    "dashboard", "workspace", "profile", "settings", "compare", "upload",
}


def normalize_date_iso(raw: str | None) -> str | None:
    """Normalizes date strings (15/09/2026, 15-09-2026, 15 September 2026) to ISO YYYY-MM-DD."""
    if not raw:
        return None
    raw_clean = str(raw).strip()
    
    # DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    m1 = re.search(r"\b(\d{1,2})[/\-\.](\d{1,2})[/\-\.](\d{4})\b", raw_clean)
    if m1:
        d, m, y = int(m1.group(1)), int(m1.group(2)), int(m1.group(3))
        if 1 <= d <= 31 and 1 <= m <= 12:
            return f"{y:04d}-{m:02d}-{d:02d}"

    # YYYY/MM/DD or YYYY-MM-DD
    m2 = re.search(r"\b(\d{4})[/\-\.](\d{1,2})[/\-\.](\d{1,2})\b", raw_clean)
    if m2:
        y, m, d = int(m2.group(1)), int(m2.group(2)), int(m2.group(3))
        if 1 <= d <= 31 and 1 <= m <= 12:
            return f"{y:04d}-{m:02d}-{d:02d}"

    months = {
        "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
        "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12
    }
    m3 = re.search(r"\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b", raw_clean)
    if m3:
        d = int(m3.group(1))
        mon_str = m3.group(2).lower()[:3]
        y = int(m3.group(3))
        if mon_str in months and 1 <= d <= 31:
            m = months[mon_str]
            return f"{y:04d}-{m:02d}-{d:02d}"

    return raw_clean


def is_suspicious_value(val: str | None) -> bool:
    """
    Returns True if val is:
      - empty / None
      - a known OCR/garbage/navigation token (proof, receipt, oring, dashboard, ...)
      - a bare number without any unit or currency context (e.g. isolated "100", "60", "0.01", "3")
    A value with a unit (₹, Crore, Lakh, %, years, months) or real words is NOT suspicious.
    """
    if not val:
        return True
    s = str(val).strip().lower()
    if not s or s in _TRASH_EXACT:
        return True
    
    for sub in _SUSPICIOUS_SUBSTRINGS_ALWAYS:
        if sub in s:
            return True

    s_words = set(re.findall(r"\b[a-z]+\b", s))
    for sub in _SUSPICIOUS_SUBSTRINGS_WORD:
        if sub == s or sub in s_words:
            return True

    if re.match(r"^[\d,]+(?:\.\d+)?$", s):
        return True
    
    m_curr = re.match(r"^₹\s*([\d,]+(?:\.\d+)?)$", s)
    if m_curr:
        try:
            num = float(m_curr.group(1).replace(",", ""))
            if num >= 1000:
                return False
        except ValueError:
            pass
        return True
    return False


from app.utils.tender.structure_analyzer import (
    is_toc_page,
    is_digital_signature_noise,
    extract_running_headers_footers,
    clean_page_text_for_semantic_analysis,
    classify_document_sections
)


def validate_tender_number(val: str | None) -> str | None:
    """Validates tender/NIT reference number and strips trailing keyword boundaries."""
    if not val:
        return None
    val = re.sub(r"\s+", " ", str(val)).strip()
    val = re.sub(r"\s*-\s*", "-", val)
    
    # Strip trailing keyword boundaries like '. Status', ' Status', ' Dated', ' Date'
    val = re.sub(r"[\.\s]*(?:Status|Dated|Date|Issue Date|Notice|Deadline|Opening)\b.*$", "", val, flags=re.IGNORECASE).strip()
    val = val.rstrip(".-_ ,:")

    if is_suspicious_value(val):
        return None
    lower_v = val.lower()
    bad_tender_keywords = {"oring", "overview", "details", "contents", "section", "table", "clause", "notice", "dashboard", "sub:", "subject:", "name of work"}
    if lower_v in bad_tender_keywords or any(lower_v.startswith(b) for b in ("sub:", "subject:", "name of work")):
        return None
    if not re.search(r"[\d/\-_\.]", val) and len(val) < 5:
        return None
    return val


def validate_project_location(val: str | None) -> str | None:
    """Validates project location and rejects digital signatures & portal metadata."""
    if not val:
        return None
    val = str(val).strip()
    if is_suspicious_value(val) or is_digital_signature_noise(val):
        return None
    lower_v = val.lower()
    bad_loc_keywords = {
        "overview", "details", "contents", "summary", "scope", "section", "table",
        "notice", "clause", "schedule", "oring", "dashboard", "workspace",
        "eprocure", "eproc", "digital", "signed", "signature", "verification", "portal",
        "project length", "project stretch", "consultancy package", "assignment period",
        "project cost", "sr. no", "serial no", "server", "location: eprocure"
    }
    if any(b in lower_v for b in bad_loc_keywords):
        return None
    return val
def validate_issuing_authority(val: str | None) -> str | None:
    """Validates issuing authority organization."""
    if not val:
        return None
    val = str(val).strip()
    if is_suspicious_value(val):
        return None
    lower_v = val.lower()
    bad_auth_keywords = {"overview", "details", "contents", "summary", "section", "table", "notice", "clause", "schedule", "oring", "requirements", "documents", "dashboard"}
    if lower_v in bad_auth_keywords:
        return None
    return val


def validate_financial_amount(raw: str | None) -> str | None:
    """
    Try to return a clean financial string.
    Returns None if the value cannot be trusted.
    """
    if not raw:
        return None
    raw = str(raw).strip()
    if is_suspicious_value(raw):
        return None
    if "%" in raw:
        return raw
    if re.search(r"\b(crore|cr|lakh|lakhs|million|billion|thousand)\b", raw, re.IGNORECASE):
        return raw
    if re.search(r"[₹$]", raw):
        num_match = re.search(r"[\d,]+(?:\.\d+)?", raw)
        if num_match:
            try:
                n = float(num_match.group(0).replace(",", ""))
                if n >= 1000:
                    return raw
            except ValueError:
                pass
        return None
    return None


def extract_with_source(text: str, pattern: str, pages: list[dict] = None,
                        group_num: int = 1, flags=re.IGNORECASE):
    """Return (value, page_number, source_snippet) for first match of pattern."""
    match = re.search(pattern, text, flags)
    if not match:
        return None, None, None
    val = match.group(group_num).strip()
    source_snippet = match.group(0).strip()
    page_num = find_page_for_text(pages, source_snippet) if pages else None
    return val, page_num, source_snippet


# ---------------------------------------------------------------------------
# Generic Table & Key-Value Line Extraction (PASS 1)
# ---------------------------------------------------------------------------

def _extract_key_value_tables(full_text: str, pages: list[dict] = None) -> dict:
    """
    Parses key-value tables and NIT parameter summary blocks across ALL pages.
    Splits text by table delimiters ('|', ':', tabs, multiple spaces) and checks for field labels.
    Supports concatenated keys like ESTIMATEDVALUE, IMPLEMENTATIONPERIOD, O&MPERIOD, EMPLOYER.
    """
    kv_data = {}
    lines = full_text.splitlines()

    label_map = [
        ("tender_number", [
            r"tender\s*(?:no|number|ref|reference)", r"nit\s*(?:no|number|notice)?",
            r"notice\s*inviting\s*tender\s*no", r"bid\s*ref", r"rfp\s*no",
            r"tenderno", r"nitno", r"refno"
        ]),
        ("estimated_cost", [
            r"estimated\s*(?:cost|value|amount|project\s*cost)", r"tender\s*value", r"project\s*cost",
            r"approximate\s*cost", r"contract\s*value", r"ecv",
            r"estimatedvalue", r"estimatedcost", r"projectcost", r"tendervalue", r"contractvalue"
        ]),
        ("emd_amount", [
            r"earnest\s*money(?:\s*deposit)?", r"\bemd\b", r"bid\s*security", r"emdamount", r"earnestmoney"
        ]),
        ("tender_fee", [
            r"tender\s*fee", r"document\s*fee", r"cost\s*of\s*tender", r"bid\s*document\s*fee", r"tenderfee", r"documentfee"
        ]),
        ("performance_security", [
            r"performance\s*security", r"performance\s*guarantee", r"\bpbg\b", r"performancesecurity", r"performanceguarantee"
        ]),
        ("submission_deadline", [
            r"submission\s*deadline", r"last\s*date\s*of\s*submission", r"bid\s*submission\s*end", r"closing\s*date", r"submissiondeadline", r"closingdate"
        ]),
        ("bid_opening_date", [
            r"bid\s*opening", r"technical\s*bid\s*opening", r"opening\s*date", r"bidopening", r"bidopeningdate"
        ]),
        ("minimum_turnover", [
            r"minimum\s*(?:annual\s*)?turnover", r"average\s*(?:annual\s*)?turnover", r"annual\s*turnover", r"minimumturnover", r"annualturnover"
        ]),
        ("minimum_experience", [
            r"minimum\s*experience", r"similar\s*work\s*experience", r"relevant\s*experience", r"minimumexperience", r"workexperience"
        ]),
        ("project_location", [
            r"project\s*location", r"work\s*location", r"site\s*location", r"place\s*of\s*work", r"projectlocation", r"sitelocation", r"worklocation", r"location"
        ]),
        ("scope_of_work", [
            r"scope\s*of\s*work", r"name\s*of\s*work", r"description\s*of\s*work", r"scopeofwork", r"nameofwork"
        ]),
        ("project_duration", [
            r"completion\s*period", r"contract\s*period", r"project\s*duration", r"implementation\s*period", r"time\s*for\s*completion", r"implementationperiod", r"completionperiod", r"projectduration", r"contractperiod"
        ]),
        ("issuing_authority", [
            r"issuing\s*authority", r"procuring\s*entity", r"procuring\s*authority", r"employer", r"client", r"issuingauthority", r"employername"
        ]),
        ("project_capacity", [
            r"project\s*capacity", r"plant\s*capacity", r"capacity", r"projectcapacity"
        ]),
        ("o_and_m_period", [
            r"o\s*&\s*m\s*period", r"operation\s*and\s*maintenance\s*period", r"om\s*period", r"o&mperiod", r"omperiod"
        ]),
        ("tender_type", [
            r"tender\s*type", r"type\s*of\s*tender", r"tendertype"
        ]),
        ("required_documents", [
            r"required\s*documents?", r"list\s*of\s*documents", r"document\s*required", r"documents\s*to\s*be\s*submitted", r"required\s*certificates?", r"balance\s*sheet\s*required", r"certificate\s*required"
        ]),
    ]

    for line in lines:
        line_str = line.strip()
        if not line_str:
            continue
        
        parts = [p.strip() for p in re.split(r"\||:|\t|\s{3,}", line_str) if p.strip()]
        if len(parts) >= 2:
            key_part = parts[0].lower()
            key_part_clean = re.sub(r"[_\s\-\(\):]", "", key_part)
            val_part = parts[1]

            for field_name, patterns in label_map:
                if field_name in kv_data:
                    continue
                for pat in patterns:
                    pat_clean = re.sub(r"[_\s\-\(\):]", "", pat)
                    matched = False
                    if pat_clean and pat_clean in key_part_clean:
                        matched = True
                    elif re.search(r"\b" + pat + r"\b", key_part, re.IGNORECASE):
                        matched = True

                    if matched:
                        if not is_suspicious_value(val_part):
                            kv_data[field_name] = {
                                "value": val_part,
                                "source_text": line_str,
                                "page": find_page_for_text(pages, line_str) or 1
                            }
                            break

    return kv_data


def is_invalid_title(title: str) -> bool:
    if not title:
        return True
    s = title.strip()
    if len(s) < 10:
        return True
    if re.search(r"^[a-z]{1,8}\.$", s, re.IGNORECASE):  # matches "ment.", "ing.", etc.
        return True
    if s.lower() in ("volume", "section", "table of contents", "index", "notice inviting tender", "tender document", "part i", "volume i"):
        return True
    if re.search(r"(?:ment\.|entitlement\.|ment\b|entitlement\b|clauses and annexure|illustrative sample|test corpus|engineering, procurement and construction \(epc\) tender document)", s, re.IGNORECASE):
        return True
    return False


def score_title_candidates(text: str, pages: list[dict] = None) -> tuple[str | None, int | None, str | None]:
    """
    Candidate Title Scoring Engine.
    Evaluates title candidates based on explicit labels, position, length, and penalizes TOC/disclaimers.
    Strictly filters out truncated fragments like 'ment.'.
    Returns (best_title, page_num, source_snippet).
    """
    candidates = []

    def sanitize_cand(cand: str) -> str:
        s = " ".join(cand.split()).strip()
        s = re.sub(r"\s*(?:1\.|Tender\s*Details|Tender\s*Number|NIT\s*Number|Location|Estimated|Contract\s*Period|Publication\s*Date|Issuing\s*Authority).*$", "", s, flags=re.IGNORECASE).strip()
        s = re.sub(r"^\s*(?:Notice\s*Inviting\s*Tender|Tender\s*Document|Invitation\s*for\s*Bids|Name\s*of\s*Work|Project\s*Title|Subject)\s*[:\-&]?\s*", "", s, flags=re.IGNORECASE).strip()
        return s

    # Source 1: Explicit labels (single-line or line-bounded match with mandatory colon/dash)
    label_patterns = [
        r"\b(?:Name\s*of\s*(?:the\s*)?Work|Tender\s*Title|Project\s*Title|Description\s*of\s*Work)\s*[:\-]\s*([^\n]{10,250})",
        r"\bSubject\s*[:\-]\s*([^\n]{10,250})",
        r"\bTender\s*Title\s*[:\-]\s*([^\n]{10,250})",
    ]
    for pat in label_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            clean = sanitize_cand(m.group(1))
            if clean and not is_invalid_title(clean):
                candidates.append((clean, 1, m.group(0), 80))

    # Source 2: Page 1 and Page 2 prominent multi-line blocks
    if pages and len(pages) > 0:
        for pg_idx in range(min(3, len(pages))):
            p_lines = [l.strip() for l in pages[pg_idx].get("text", "").split("\n") if l.strip()]
            
            block = []
            for line in p_lines:
                clean_l = sanitize_cand(line)
                u_line = line.upper()
                if any(bad in u_line for bad in ["TENDER REFERENCE", "NIT NUMBER", "ESTIMATED PROJECT COST", "CONTRACT PERIOD", "PUBLICATION DATE", "ILLUSTRATIVE SAMPLE"]):
                    if block:
                        break
                    continue
                if any(hdr in u_line for hdr in ["NOTICE INVITING TENDER", "EPC TENDER DOCUMENT", "MINISTRY OF", "NATIONAL HIGHWAYS", "GOVERNMENT OF"]):
                    continue
                if len(clean_l) >= 15 and not is_invalid_title(clean_l):
                    block.append(clean_l)
                    if len(" ".join(block)) >= 40:
                        break

            if block:
                joined = " ".join(block)
                if len(joined) >= 15 and not is_invalid_title(joined):
                    candidates.append((joined, pages[pg_idx].get("page", pg_idx+1), joined, 75))

    best_candidate = None
    best_score = -100
    best_pg = None
    best_src = None

    disclaimer_words = [
        "clauses and annexure", "does not represent", "illustrative sample",
        "instructions to bidders", "table of contents", "index", "contents",
        "digitally signed", "eprocure", "all rights reserved", "confidential"
    ]

    for cand_text, pg, src, base_score in candidates:
        if is_invalid_title(cand_text):
            continue
        cand_lower = cand_text.lower()
        score = base_score

        if 30 <= len(cand_text) <= 220:
            score += 15

        if any(w in cand_lower for w in disclaimer_words):
            score -= 100

        if is_suspicious_value(cand_text):
            score -= 100

        if score > best_score and score > 25:
            best_score = score
            best_candidate = cand_text[:300]
            best_pg = pg
            best_src = src

    return best_candidate, best_pg, best_src


# ---------------------------------------------------------------------------
# Main Extraction Entry Point (Multi-Pass Generic Pipeline)
# ---------------------------------------------------------------------------

def extract_tender_information(text: str, pages: list[dict] = None) -> dict:
    """
    Multi-pass, context-aware, strictly validated generic information extractor for TenderIQ.
    Supports 100+ page PDFs from any domain.
    """

    info: dict = {
        # Identification
        "tender_number": None,
        "nit_number": None,
        "tender_reference_number": None,
        "tender_id": None,
        "title": None,
        "issuing_authority": None,
        "department": None,
        "organisation": None,
        "client": None,
        "project_name": None,
        "tender_type": None,
        "procurement_type": None,
        "contract_type": None,

        # Project
        "project_description": None,
        "project_location": None,
        "state": None,
        "district": None,
        "city": None,
        "project_length_km": None,
        "project_area": None,
        "project_duration": None,
        "completion_period": None,
        "work_scope": None,
        "scope_of_work": None,
        "sector": None,
        "category": None,

        # Financial — strict contextual separation
        "estimated_cost": None,
        "estimated_cost_cr": None,
        "tender_value": None,
        "project_cost": None,
        "contract_value": None,
        "bid_amount": None,       # ALWAYS None — bidder has not quoted
        "quoted_amount": None,    # ALWAYS None — bidder has not quoted
        "emd_amount": None,
        "bid_security": None,
        "earnest_money": None,
        "tender_fee": None,
        "processing_fee": None,
        "performance_security": None,
        "performance_guarantee": None,
        "security_deposit": None,
        "gst": None,
        "taxes": None,
        "payment_terms": None,

        # Dates
        "tender_date": None,
        "publication_date": None,
        "document_download_start": None,
        "document_download_end": None,
        "bid_start_date": None,
        "bid_end_date": None,
        "submission_deadline": None,
        "pre_bid_meeting_date": None,
        "pre_bid_meeting_location": None,
        "technical_bid_opening_date": None,
        "financial_bid_opening_date": None,
        "bid_opening_date": None,
        "award_date": None,

        # Eligibility
        "minimum_turnover": None,
        "average_turnover": None,
        "net_worth_requirement": None,
        "minimum_experience": None,
        "similar_work_experience": None,
        "technical_qualification": None,
        "licenses": [],
        "certifications": [],

        # Required documents
        "required_documents": [],

        # Source & Verification Metadata
        "sources": {},
        "verification_status": "NEEDS REVIEW"
    }

    if not text:
        info["verification_status"] = "INSUFFICIENT SOURCE DATA"
        return info

    # Filter running headers/footers and TOC pages
    headers_to_remove = set()
    non_toc_pages = []
    if pages:
        headers_to_remove = extract_running_headers_footers(pages)
        for p in pages:
            p_t = p.get("text", "")
            if not is_toc_page(p_t, p.get("page", 1)):
                non_toc_pages.append(p)
    else:
        non_toc_pages = pages or []

    # Clean text for search
    cleaned_page_texts = [clean_page_text_for_semantic_analysis(p.get("text", ""), headers_to_remove) for p in non_toc_pages]
    full_search_text = "\n\n".join(cleaned_page_texts) if cleaned_page_texts else text

    # ── PASS 1: Table & Summary Block Extraction ────────────────────────────
    kv_extracted = _extract_key_value_tables(full_search_text, non_toc_pages)
    for field, data in kv_extracted.items():
        val = data.get("value")
        if not val or is_suspicious_value(str(val)):
            continue
        # Skip title and scope_of_work in PASS 1 to let score_title_candidates and scope_patterns manage them cleanly
        if field in ("title", "scope_of_work", "name_of_work"):
            continue
        if field in info and (not info[field] or (isinstance(info[field], list) and len(info[field]) == 0)):
            if field == "tender_number":
                clean_tn = validate_tender_number(val)
                if clean_tn:
                    info["tender_number"] = clean_tn
                    info["nit_number"] = clean_tn
                    info["tender_reference_number"] = clean_tn
                    info["sources"]["tender_number"] = {"value": clean_tn, "display": clean_tn, "page": data["page"], "source_text": data["source_text"], "confidence": "high"}
            elif field == "project_location":
                clean_loc = validate_project_location(val)
                if clean_loc:
                    info["project_location"] = clean_loc
                    info["sources"]["project_location"] = {"value": clean_loc, "display": clean_loc, "page": data["page"], "source_text": data["source_text"], "confidence": "high"}
            elif field == "issuing_authority":
                clean_auth = validate_issuing_authority(val)
                if clean_auth:
                    info["issuing_authority"] = clean_auth
                    info["sources"]["issuing_authority"] = {"value": clean_auth, "display": clean_auth, "page": data["page"], "source_text": data["source_text"], "confidence": "high"}
            elif field == "required_documents":
                if isinstance(val, str):
                    info["required_documents"] = [d.strip() for d in re.split(r"[,;\n]", val) if d.strip()]
                elif isinstance(val, list):
                    info["required_documents"] = val
                info["sources"]["required_documents"] = {"value": info["required_documents"], "display": str(info["required_documents"]), "page": data["page"], "source_text": data["source_text"], "confidence": "high"}
            else:
                info[field] = val
                info["sources"][field] = {"value": val, "display": str(val), "page": data["page"], "source_text": data["source_text"], "confidence": "high"}

    # ── PASS 2: Deterministic Regex Extractions ─────────────────────────────

    # 1. Tender Reference Number
    if not info["tender_number"]:
        nit_patterns = [
            r"Tender\s*Reference\s*(?:No\.?|Number)?\s*[:\-]?\s*([A-Za-z0-9/\-_\.\s]{3,60}?)(?=\r?\n|$|\bDate\b|\bDated\b|\bSubject\b|\bSub\b|\bStatus\b)",
            r"NIT\s*(?:No\.?|Number|Notice)?\s*[:\-]?\s*([A-Za-z0-9/\-_\. ]{3,60})",
            r"Notice\s*Inviting\s*Tender\s*(?:No\.?|Number)?\s*[:\-]?\s*([A-Za-z0-9/\-_\. ]{3,60})",
            r"Tender\s*(?:No\.?|Notice\s*No\.?|Ref\.?\s*No\.?)\s*[:\-]?\s*([A-Za-z0-9/\-_\. ]{3,60})",
            r"Bid\s*Ref(?:erence)?\s*[:\-]?\s*([A-Za-z0-9/\-_\. ]{3,60})",
            r"Tender\s*ID\s*[:\-]?\s*([A-Za-z0-9/\-_\.]{3,40})",
            r"RFP\s*(?:No\.?|Number)?\s*[:\-]?\s*([A-Za-z0-9/\-_\.]{3,40})",
        ]
        for pat in nit_patterns:
            val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages)
            val = validate_tender_number(val)
            if val:
                info["nit_number"] = val
                info["tender_number"] = val
                info["tender_reference_number"] = val
                info["sources"]["tender_number"] = {
                    "value": val, "display": val,
                    "page": pg or 1, "source_text": src, "confidence": "high"
                }
                break

    # 2. Title Candidate Scoring Engine
    best_title, title_pg, title_src = score_title_candidates(full_search_text, non_toc_pages)
    if best_title:
        info["title"] = best_title
        info["sources"]["title"] = {
            "value": best_title, "display": best_title,
            "page": title_pg or 1, "source_text": title_src, "confidence": "high"
        }

    # 3. Issuing Authority
    auth_patterns = [
        r"(?:Issuing\s*Authority|Tender\s*Inviting\s*Authority|Client|Employer|Procuring\s*Entity|Procuring\s*Authority)\s*[:\-]?\s*([A-Za-z0-9\s,\.\(\)\&]{4,100}?)(?=\n|\.|Department|Certificates|Documents|Requirements)",
        r"(Ministry\s+of\s+[A-Za-z0-9\s\,\&]+(?:\(Regional\s+Office[A-Za-z0-9\s,]*\))?|Government\s+of\s+[A-Za-z0-9\s,\&]+|Highways\s+Department[A-Za-z0-9\s,\.]*|National\s+Highways\s+Authority\s+of\s+India|NHAI|CPWD|Public\s+Works\s+Department|PWD|Indian\s+Railways|NTPC|BHEL|ONGC|IOCL|ISRO|Government\s+Hospital[A-Za-z0-9\s,\.]*|Health\s+Department|Medical\s+Services\s+Corporation|Public\s+Sector\s+Energy\s+Authority)",
        r"(?:Issued|Invited)\s*by\s*[:\-]?\s*([A-Za-z0-9\s,\.\(\)]{4,100}?)(?=\n|\.)",
        r"(Regional\s+Officer,\s*[A-Za-z\s]+)",
    ]
    for pat in auth_patterns:
        val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages)
        val = validate_issuing_authority(val)
        if val:
            clean_auth = val.strip()
            clean_auth = re.sub(r"\s*(?:Tender|NIT|Notice|Ref|Hospital\s*Tender)\s*(?:No\.?|Number)?\s*[:\-]?\s*.*$", "", clean_auth, flags=re.IGNORECASE).strip()
            if len(clean_auth) >= 3:
                info["issuing_authority"] = clean_auth
                info["department"] = clean_auth
                info["client"] = clean_auth
                info["sources"]["issuing_authority"] = {
                    "value": clean_auth, "display": clean_auth,
                    "page": pg or 1, "source_text": src, "confidence": "high"
                }
                break

    # 4. Scope of Work (TOC & Navigation Rejection)
    scope_patterns = [
        r"Scope\s*of\s*Work\s*[:\-]?\s*(.*?)(?=\n\s*(?:1\.|NIT|Eligibility|Financial|\n\n))",
        r"Description\s*of\s*Work\s*[:\-]?\s*(.*?)(?=\n\s*(?:1\.|NIT|\n\n))",
        r"Nature\s*of\s*Work\s*[:\-]?\s*(.*?)(?=\n\s*(?:1\.|NIT|\n\n))",
    ]
    for pat in scope_patterns:
        val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages, flags=re.IGNORECASE | re.DOTALL)
        if val:
            clean_scope = " ".join(val.split()).strip()
            # Filter TOC navigation strings (e.g. "I 5 Instructions to Bidders I 6")
            if len(clean_scope) >= 15 and not re.search(r"^[IVXLCDM\d\s\.]+(?:Instructions|Eligibility|Financial)", clean_scope) and not is_suspicious_value(clean_scope):
                info["scope_of_work"] = clean_scope[:500]
                info["work_scope"] = clean_scope[:500]
                info["sources"]["scope_of_work"] = {
                    "value": clean_scope[:500], "display": clean_scope[:500],
                    "page": pg or 1, "source_text": src, "confidence": "high"
                }
                break

    # 5. Project Location
    if not info["project_location"]:
        loc_patterns = [
            r"(?:Project\s*Location|Work\s*Location|Site\s*Location|Location)[\s:\-\n]+([A-Za-z0-9\s,\-\.]{3,80}?)(?=\n|\.|Project|Tender|NIT)",
            r"(?:in\s+the\s+district\s+of|in\s+the\s+state\s+of)\s*[:\-]?\s*([A-Za-z\s,]{3,60}?)(?:\s+on\s+EPC|\s+mode|\.|,)",
            r"State\s*[:\-]?\s*([A-Za-z\s]{3,40})(?=\n|,)",
        ]
        for pat in loc_patterns:
            val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages)
            val = validate_project_location(val)
            if val:
                loc_clean = val.strip()
                if len(loc_clean) >= 3:
                    info["project_location"] = loc_clean
                    info["sources"]["project_location"] = {
                        "value": loc_clean, "display": loc_clean,
                        "page": pg or 1, "source_text": src, "confidence": "high"
                    }
                    break

    # 6. Financial Details
    cost_patterns = [
        r"(?:Estimated\s*(?:Project\s*|Tender\s*)?Cost|Tender\s*Value|Project\s*Cost|Approx(?:imate)?\s*Cost|Estimated\s*Contract\s*Value|ECV)\s*[:\-]?\s*(?:[₹Rs\.INR■$]+\s*)?(\d[\d,\.]*)\s*(Crore|Cr\.?|Lakh|Lakhs|Million)\b",
        r"(?:[₹■]|Rs\.?|INR)\s*(\d[\d,\.]*)\s*(Crore|Cr\.?|Lakh|Lakhs)\b",
    ]
    for pat in cost_patterns:
        match = re.search(pat, full_search_text, re.IGNORECASE)
        if match:
            num_str = match.group(1).replace(",", "")
            unit_str = (match.group(2) or "").lower().strip(".")
            try:
                numeric_val = float(num_str)
                if numeric_val <= 0:
                    continue
                if "lakh" in unit_str:
                    cr_val = round(numeric_val / 100.0, 4)
                    display_cost = f"₹{numeric_val:g} Lakh"
                else:
                    cr_val = numeric_val
                    display_cost = f"₹{numeric_val:g} Crore"

                info["estimated_cost"] = display_cost
                info["tender_value"] = display_cost
                info["project_cost"] = display_cost
                info["estimated_cost_cr"] = cr_val
                info["sources"]["estimated_cost"] = {
                    "value": cr_val,
                    "display": display_cost,
                    "unit": "Crore" if "crore" in unit_str or "cr" in unit_str else "Lakh",
                    "currency": "INR",
                    "page": find_page_for_text(non_toc_pages, match.group(0)) or 1,
                    "source_text": match.group(0),
                    "confidence": "high"
                }
                break
            except ValueError:
                pass

    # EMD / Bid Security
    emd_patterns = [
        r"(?:EMD|Earnest\s*Money(?:\s*Deposit)?|Bid\s*Security|Security\s*Deposit)\s*(?:Amount)?\s*[:\-]?\s*(?:[₹Rs\.INR■$]+\s*)?(\d[\d,\.]*\s*(?:Crore|Cr\.?|Lakh|Lakhs|Thousands|Thousand))\b",
        r"(?:EMD|Earnest\s*Money(?:\s*Deposit)?|Bid\s*Security)\s*(?:Amount)?\s*[:\-]?\s*(\d[\d\.]*\s*%\s*of\s*(?:contract\s*value|estimated\s*cost|tender\s*value)[^;\n]{0,60})",
    ]
    for pat in emd_patterns:
        val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages)
        if val and "proof" not in val.lower():
            info["emd_amount"] = val
            info["bid_security"] = val
            info["sources"]["emd_amount"] = {
                "value": val, "display": val,
                "page": pg or 1, "source_text": src, "confidence": "high"
            }
            break

    # Tender Fee
    fee_patterns = [
        r"(?:Tender\s*Fee|Cost\s*of\s*(?:Tender\s*)?Document|Document\s*Fee|Bid\s*Document\s*Fee|Processing\s*Fee)\s*[:\-]?\s*(?:[₹Rs\.INR■$]+\s*)?(\d[\d,\.]*)\s*(?:/-|Rupees|Rs\.?)?(?!\s*(?:Crore|Cr|Lakh|%))",
    ]
    for pat in fee_patterns:
        val, pg, src = extract_with_source(full_search_text, pat, non_toc_pages)
        if val:
            try:
                num_val = float(val.replace(",", ""))
                if num_val >= 100:
                    display_fee = f"₹{num_val:,.0f}"
                    info["tender_fee"] = display_fee
                    info["processing_fee"] = display_fee
                    info["sources"]["tender_fee"] = {
                        "value": display_fee, "display": display_fee,
                        "page": pg or 1, "source_text": src, "confidence": "high"
                    }
                    break
            except ValueError:
                pass

    # Dates
    _DATE = (
        r"(\d{1,2}[./\-]\d{1,2}[./\-]\d{4}"
        r"|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}"
        r"(?:\s+(?:at|by|,)?\s*[\d:]+\s*(?:AM|PM|Hrs|hrs|IST)?)?)"
    )

    pub_m = re.search(r"(?:Publication\s*Date|Tender\s*Date|Dated|Date\s*of\s*Issue)[\s:\-\n]*" + _DATE, full_search_text, re.IGNORECASE)
    if pub_m:
        dt = pub_m.group(1).strip()
        info["publication_date"] = dt
        info["tender_date"] = dt
        info["sources"]["publication_date"] = {
            "value": dt, "display": dt,
            "page": find_page_for_text(non_toc_pages, pub_m.group(0)) or 1,
            "source_text": pub_m.group(0), "confidence": "high"
        }

    deadline_m = re.search(
        r"(?:Submission\s*(?:Deadline|End\s*Date)|Last\s*Date\s*(?:of\s*Submission|for\s*bid|for\s*receipt)|Bid\s*Due\s*Date|Closing\s*Date)[\s:\-\n]*" + _DATE,
        full_search_text, re.IGNORECASE
    )
    if deadline_m:
        dt = deadline_m.group(1).strip()
        info["submission_deadline"] = dt
        info["bid_end_date"] = dt
        info["sources"]["submission_deadline"] = {
            "value": dt, "display": dt,
            "page": find_page_for_text(non_toc_pages, deadline_m.group(0)) or 1,
            "source_text": deadline_m.group(0), "confidence": "high"
        }

    opening_m = re.search(
        r"(?:Technical\s*Bid\s*Opening|Bid\s*Opening(?:\s*Date)?|Opening\s*Date)[\s:\-\n]*" + _DATE,
        full_search_text, re.IGNORECASE
    )
    if opening_m:
        dt = opening_m.group(1).strip()
        info["bid_opening_date"] = dt
        info["technical_bid_opening_date"] = dt
        info["sources"]["bid_opening_date"] = {
            "value": dt, "display": dt,
            "page": find_page_for_text(non_toc_pages, opening_m.group(0)) or 1,
            "source_text": opening_m.group(0), "confidence": "high"
        }

    # Minimum Turnover
    turnover_patterns = [
        r"(?:Minimum\s*(?:Annual\s*)?|Average\s*Annual\s*)Turnover[^\n:]*?[:\-]?\s*(?:[₹Rs\.INR■$]+\s*)?([\d,\.]+\s*(?:Crore|Cr\.?|Lakh|Lakhs))\b",
    ]
    for pat in turnover_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            info["minimum_turnover"] = m.group(1).strip()
            info["sources"]["minimum_turnover"] = {
                "value": m.group(1).strip(), "display": m.group(1).strip(),
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # Minimum Experience
    exp_patterns = [
        r"(?:Minimum\s*)?(?:relevant\s*)?[Ee]xperience[\s:\-\n]+([\d\.]+\s*(?:Years|years|Yrs|yrs))\b",
        r"Experience[\s:\-\n]+(\d+\s*similar[^\n]{0,60})",
        r"Similar\s*(?:Project\s*)?Experience[\s:\-\n]+([^\n]{5,100})",
        r"At\s+least\s+(\d+\s+similar[^\n]{0,60})",
    ]
    for pat in exp_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            info["minimum_experience"] = val
            info["sources"]["minimum_experience"] = {
                "value": val, "display": val,
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # Defect Liability Period (DLP)
    dlp_patterns = [
        r"(?:Defect\s*Liability\s*Period|DLP|Maintenance\s*Period|Warranty\s*Period)\s*[:\-]?\s*([^\n\.]{3,80})",
        r"(\d+\s*(?:months?|years?|yrs?|days?))\s*(?:defect\s*liability|maintenance\s*period|warranty)",
    ]
    for pat in dlp_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            info["defect_liability_period"] = val
            info["sources"]["defect_liability_period"] = {
                "value": val, "display": val,
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # Liquidated Damages (LD)
    ld_patterns = [
        r"(?:Liquidated\s*Damages|Penalty\s*Clause|\bLD\b)\s*[:\-]?\s*([^\n\.]{5,120})",
        r"(\d+(?:\.\d+)?\s*%\s*(?:per\s*(?:day|week|month)|of\s*contract\s*value)[^\n\.]{0,80})",
    ]
    for pat in ld_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            info["liquidated_damages"] = val
            info["sources"]["liquidated_damages"] = {
                "value": val, "display": val,
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # Payment Terms
    payment_patterns = [
        r"(?:Payment\s*Terms|Terms\s*of\s*Payment|Mode\s*of\s*Payment)\s*[:\-]?\s*([^\n\.]{5,150})",
    ]
    for pat in payment_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            info["payment_terms"] = val
            info["sources"]["payment_terms"] = {
                "value": val, "display": val,
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # Technical Requirements
    tech_patterns = [
        r"(?:Technical\s*Requirements?|Technical\s*Specifications?|Technical\s*Criteria)\s*[:\-]?\s*([^\n\.]{5,150})",
    ]
    for pat in tech_patterns:
        m = re.search(pat, full_search_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            info["technical_requirements"] = val
            info["sources"]["technical_requirements"] = {
                "value": val, "display": val,
                "page": find_page_for_text(non_toc_pages, m.group(0)) or 1,
                "source_text": m.group(0), "confidence": "high"
            }
            break

    # ── PASS 3: Calculate Dynamic Verification Status ────────────────────────
    core_fields_found = sum(1 for k in ["tender_number", "title", "issuing_authority", "estimated_cost", "submission_deadline"] if info.get(k))
    if core_fields_found >= 4:
        info["verification_status"] = "VERIFIED"
    elif core_fields_found >= 2:
        info["verification_status"] = "PARTIALLY VERIFIED"
    else:
        info["verification_status"] = "NEEDS REVIEW"

    return info


def build_canonical_fact(
    field_name: str,
    raw_val: Any,
    source_info: Optional[Dict[str, Any]] = None,
    default_status: FactStatus = FactStatus.NOT_IDENTIFIED,
    default_method: ExtractionMethod = ExtractionMethod.RULE
) -> CanonicalTenderFact:
    if source_info:
        val_str = str(source_info.get("display") or source_info.get("value") or raw_val or "")
        page = source_info.get("page")
        src_text = source_info.get("source_text")
        conf_str = str(source_info.get("confidence", "high")).lower()
        conf = 0.95 if conf_str == "high" else (0.75 if conf_str == "medium" else 0.5)
        method_str = str(source_info.get("method", default_method.value))
        try:
            method = ExtractionMethod(method_str)
        except ValueError:
            method = default_method
        
        status = FactStatus.IDENTIFIED if val_str and not is_suspicious_value(val_str) else default_status
        return CanonicalTenderFact(
            field_name=field_name,
            value=val_str if status == FactStatus.IDENTIFIED else None,
            normalized_value=source_info.get("value") or raw_val,
            source_page=page,
            evidence=src_text,
            method=method,
            confidence=conf,
            status=status
        )

    if raw_val is not None:
        val_str = str(raw_val).strip()
        status = FactStatus.IDENTIFIED if val_str and not is_suspicious_value(val_str) else default_status
        return CanonicalTenderFact(
            field_name=field_name,
            value=val_str if status == FactStatus.IDENTIFIED else None,
            normalized_value=raw_val,
            source_page=1,
            evidence=None,
            method=default_method,
            confidence=0.85 if status == FactStatus.IDENTIFIED else 0.0,
            status=status
        )

    return CanonicalTenderFact(
        field_name=field_name,
        value=None,
        normalized_value=None,
        source_page=None,
        evidence=None,
        method=default_method,
        confidence=0.0,
        status=default_status
    )


def build_canonical_tender_store(info: Dict[str, Any]) -> CanonicalTenderStore:
    sources = info.get("sources", {})

    return CanonicalTenderStore(
        tender_number=build_canonical_fact("tender_number", info.get("tender_number"), sources.get("tender_number")),
        nit_number=build_canonical_fact("nit_number", info.get("nit_number"), sources.get("nit_number")),
        title=build_canonical_fact("title", info.get("title"), sources.get("title")),
        issuing_authority=build_canonical_fact("issuing_authority", info.get("issuing_authority"), sources.get("issuing_authority")),
        department=build_canonical_fact("department", info.get("department"), sources.get("department")),
        project_location=build_canonical_fact("project_location", info.get("project_location"), sources.get("project_location")),
        estimated_cost=build_canonical_fact("estimated_cost", info.get("estimated_cost"), sources.get("estimated_cost")),
        estimated_cost_cr=build_canonical_fact("estimated_cost_cr", info.get("estimated_cost_cr"), sources.get("estimated_cost")),
        bid_amount=build_canonical_fact("bid_amount", None, default_status=FactStatus.NOT_APPLICABLE, default_method=ExtractionMethod.USER_INPUT),
        emd_amount=build_canonical_fact("emd_amount", info.get("emd_amount"), sources.get("emd_amount")),
        tender_fee=build_canonical_fact("tender_fee", info.get("tender_fee"), sources.get("tender_fee")),
        performance_security=build_canonical_fact("performance_security", info.get("performance_security"), sources.get("performance_security")),
        submission_deadline=build_canonical_fact("submission_deadline", info.get("submission_deadline"), sources.get("submission_deadline")),
        bid_start_date=build_canonical_fact("bid_start_date", info.get("bid_start_date"), sources.get("bid_start_date")),
        bid_end_date=build_canonical_fact("bid_end_date", info.get("bid_end_date"), sources.get("bid_end_date")),
        bid_opening_date=build_canonical_fact("bid_opening_date", info.get("bid_opening_date"), sources.get("bid_opening_date")),
        technical_bid_opening_date=build_canonical_fact("technical_bid_opening_date", info.get("technical_bid_opening_date"), sources.get("technical_bid_opening_date")),
        minimum_turnover=build_canonical_fact("minimum_turnover", info.get("minimum_turnover"), sources.get("minimum_turnover")),
        minimum_experience=build_canonical_fact("minimum_experience", info.get("minimum_experience"), sources.get("minimum_experience")),
        project_duration=build_canonical_fact("project_duration", info.get("project_duration"), sources.get("project_duration")),
        completion_period=build_canonical_fact("completion_period", info.get("completion_period"), sources.get("completion_period")),
        scope_of_work=build_canonical_fact("scope_of_work", info.get("scope_of_work"), sources.get("scope_of_work")),
        technical_requirements=build_canonical_fact("technical_requirements", info.get("technical_requirements"), sources.get("technical_requirements")),
        required_documents=build_canonical_fact("required_documents", info.get("required_documents"), sources.get("required_documents")),
        payment_terms=build_canonical_fact("payment_terms", info.get("payment_terms"), sources.get("payment_terms")),
        liquidated_damages=build_canonical_fact("liquidated_damages", info.get("liquidated_damages"), sources.get("liquidated_damages")),
        defect_liability_period=build_canonical_fact("defect_liability_period", info.get("defect_liability_period"), sources.get("defect_liability_period")),
        sources=sources
    )


