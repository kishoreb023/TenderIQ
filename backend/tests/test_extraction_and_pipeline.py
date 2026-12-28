"""
TenderIQ — focused pipeline tests.

Tests cover:
  1. Financial extraction (information_extractor)
  2. OCR/proof artifact rejection
  3. AI output normalizer / garbage rejection (tender_analyzer)
  4. Company matching logic (company_matcher)
  5. Suitability scoring (suitability_scorer)
  6. Missing information detection (missing_info_engine)
  7. Checklist structure / completeness
"""
import sys
import os
import re

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

from app.utils.tender.information_extractor import (
    extract_tender_information,
    is_suspicious_value,
    validate_financial_amount,
)
from app.services.ai.tender_analyzer import (
    is_garbage_value,
    normalize_display_value,
    validate_and_clean_analysis,
)
from app.services.company_matcher import CompanyMatcher, parse_inr_crore, parse_years
from app.services.suitability_scorer import SuitabilityScorer
from app.services.missing_info_engine import MissingInfoEngine


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _ok(condition: bool, label: str):
    if condition:
        print(f"  PASS  {label}")
    else:
        print(f"  FAIL  {label}")
    return condition


TOTAL = 0
PASSED = 0


def check(condition: bool, label: str):
    global TOTAL, PASSED
    TOTAL += 1
    if _ok(condition, label):
        PASSED += 1


# ─────────────────────────────────────────────────────────────────────────────
# 1. is_suspicious_value
# ─────────────────────────────────────────────────────────────────────────────

def test_suspicious_value():
    print("\n[1] is_suspicious_value / validate_financial_amount")
    # Must be suspicious
    check(is_suspicious_value(None),           "None -> suspicious")
    check(is_suspicious_value(""),             "empty -> suspicious")
    check(is_suspicious_value("proof"),        "'proof' -> suspicious")
    check(is_suspicious_value("₹proof"),       "'₹proof' -> suspicious")
    check(is_suspicious_value("0.01"),         "'0.01' -> suspicious")
    check(is_suspicious_value("100"),          "bare '100' -> suspicious (no unit)")
    check(is_suspicious_value("60"),           "bare '60' -> suspicious")
    check(is_suspicious_value("₹100"),         "'₹100' (no unit word) -> suspicious")
    check(is_suspicious_value("receipt"),      "'receipt' -> suspicious")
    check(is_suspicious_value("not identified"), "'not identified' -> suspicious")

    # Must NOT be suspicious  
    check(not is_suspicious_value("₹100 Crore"),       "'₹100 Crore' -> NOT suspicious")
    check(not is_suspicious_value("₹60 Crore"),        "'₹60 Crore' -> NOT suspicious")
    check(not is_suspicious_value("5% of contract value"), "'5%' -> NOT suspicious")
    check(not is_suspicious_value("₹25,000"),          "'₹25,000' -> NOT suspicious for fee check in extractor")
    check(not is_suspicious_value("₹2 Lakh"),          "'₹2 Lakh' -> NOT suspicious")

    # validate_financial_amount
    check(validate_financial_amount("₹100 Crore") == "₹100 Crore", "validate: '₹100 Crore' passes")
    check(validate_financial_amount("5% of contract value") is not None, "validate: % string passes")
    check(validate_financial_amount("proof") is None,               "validate: 'proof' rejected")
    check(validate_financial_amount("100") is None,                  "validate: bare '100' rejected")
    check(validate_financial_amount("0.01") is None,                 "validate: '0.01' rejected")


# ─────────────────────────────────────────────────────────────────────────────
# 2. Financial extraction from sample text
# ─────────────────────────────────────────────────────────────────────────────

SAMPLE_TENDER_TEXT = """
NIT No: NHAI/2024/NH-44/001
Name of Work: Construction of 4-Lane Highway in Tamil Nadu on EPC Mode
Issued by: National Highways Authority of India (NHAI)
Estimated Cost: Rs. 100 Crore
Contract Duration: 18 Months
EMD: Rs. 2 Crore
Tender Fee: Rs. 25000/-
Performance Security: 5% of contract value
Minimum Annual Turnover: Rs. 60 Crore
Minimum Experience: 7 Years
Submission Deadline: 15.09.2024
Technical Bid Opening: 20.09.2024
PAN  GST Registration
Audited Balance Sheet required
Experience Certificate required
"""

def test_financial_extraction():
    print("\n[2] Financial extraction from sample text")
    result = extract_tender_information(SAMPLE_TENDER_TEXT)

    check(result.get("nit_number") is not None,        "NIT number extracted")

    # Estimated cost must have unit
    ec = result.get("estimated_cost")
    check(ec is not None and "Crore" in str(ec),       f"estimated_cost has 'Crore' unit: {ec}")
    check(ec != "100" and ec != "₹100",               f"estimated_cost is NOT bare '100': {ec}")

    # bid_amount MUST be None
    check(result.get("bid_amount") is None,            "bid_amount is None (not quoted)")
    check(result.get("quoted_amount") is None,         "quoted_amount is None")

    # EMD must have unit and not be 'proof'
    emd = result.get("emd_amount")
    check(emd is not None,                             f"EMD extracted: {emd}")
    check("proof" not in str(emd).lower(),             f"EMD does not contain 'proof': {emd}")
    check("Crore" in str(emd) or "Lakh" in str(emd),  f"EMD has unit: {emd}")

    # Tender fee — must be >= 100 and not 0.01
    fee = result.get("tender_fee")
    check(fee is not None,                             f"Tender fee extracted: {fee}")
    if fee:
        # Extract numeric from display
        nums = re.findall(r"[\d,]+", str(fee).replace(",", ""))
        if nums:
            fee_val = float(nums[0].replace(",", ""))
            check(fee_val >= 100,                      f"Tender fee >= 100: {fee_val}")

    # Performance security must preserve %
    perf = result.get("performance_security")
    check(perf is not None and "%" in str(perf),       f"Performance security preserves %: {perf}")

    # Minimum turnover must have unit
    mt = result.get("minimum_turnover")
    check(mt is not None,                              f"Minimum turnover extracted: {mt}")
    check(mt != "100" and mt != "60",                  f"Minimum turnover not bare number: {mt}")
    check("Crore" in str(mt) or "Lakh" in str(mt),    f"Minimum turnover has unit: {mt}")

    # Submission deadline
    check(result.get("submission_deadline") is not None, "submission_deadline extracted")

    # Required documents
    docs = result.get("required_documents", [])
    check(len(docs) > 0,                               f"required_documents populated: {len(docs)} items")


# ─────────────────────────────────────────────────────────────────────────────
# 3. AI garbage rejection
# ─────────────────────────────────────────────────────────────────────────────

def test_ai_garbage_rejection():
    print("\n[3] AI output normalizer — garbage rejection")

    # is_garbage_value()
    check(is_garbage_value(None),              "None -> garbage")
    check(is_garbage_value("proof"),           "'proof' -> garbage")
    check(is_garbage_value("₹proof"),          "'₹proof' -> garbage")
    check(is_garbage_value("0.01"),            "'0.01' -> garbage")
    check(is_garbage_value("100"),             "bare '100' -> garbage (no unit)")
    check(is_garbage_value("60"),              "bare '60' -> garbage")
    check(is_garbage_value("-500"),            "negative '-500' -> garbage")
    check(is_garbage_value("receipt"),         "'receipt' -> garbage")

    check(not is_garbage_value("₹100 Crore"),  "'₹100 Crore' -> ok")
    check(not is_garbage_value("₹2 Crore"),    "'₹2 Crore' -> ok")
    check(not is_garbage_value("5% of contract value"), "'5% of cv' -> ok")
    check(not is_garbage_value("₹60 Crore"),   "'₹60 Crore' -> ok")

    # normalize_display_value() — must fall back to rule-extracted
    result = normalize_display_value("proof", "₹60 Crore", "minimum_turnover")
    check(result == "₹60 Crore",               f"garbage AI -> rule fallback: {result}")

    result2 = normalize_display_value("100", None, "estimated_cost")
    check(result2 == "Not identified",         f"bare '100' AI, no rule -> 'Not identified': {result2}")

    result3 = normalize_display_value("5% of contract value", None, "performance_security")
    check(result3 == "5% of contract value",   f"% string preserved: {result3}")

    # validate_and_clean_analysis() — bid_amount always "Not identified"
    dirty = {
        "financial_details": {
            "estimated_cost": "₹100 Crore",
            "bid_amount": "₹100 Crore",     # hallucination: bid = estimate
            "emd": "proof",
            "tender_fee": "0.01",
            "performance_security": "5% of contract value",
        },
        "eligibility": {
            "minimum_turnover": "100",       # bare number, no unit
        }
    }
    extracted = {
        "estimated_cost": "₹100 Crore",
        "emd_amount": None,
        "tender_fee": None,
        "minimum_turnover": "₹60 Crore",
    }
    cleaned = validate_and_clean_analysis(dirty, extracted)
    fd = cleaned.get("financial_details", {})
    elig = cleaned.get("eligibility", {})

    check("Not identified" in str(fd.get("bid_amount")),     "bid_amount -> 'Not identified' (was hallucinated as estimate)")
    check("proof" not in str(fd.get("emd", "")).lower(),     f"EMD 'proof' rejected: {fd.get('emd')}")
    check("0.01" not in str(fd.get("tender_fee", "")),       f"fee '0.01' rejected: {fd.get('tender_fee')}")
    check("%" in str(fd.get("performance_security", "")),    f"performance_security % preserved: {fd.get('performance_security')}")
    check("Crore" in str(elig.get("minimum_turnover", "")),  f"turnover bare '100' -> rule fallback '₹60 Crore': {elig.get('minimum_turnover')}")


# ─────────────────────────────────────────────────────────────────────────────
# 4. Company Matching
# ─────────────────────────────────────────────────────────────────────────────

class _FakeCompany:
    """Minimal Company object stub for testing."""
    def __init__(self, annual_turnover=None, experience_years=None,
                 technical_capabilities=None, certifications=None,
                 licenses=None, state=None, city=None):
        self.annual_turnover = annual_turnover
        self.experience_years = experience_years
        self.technical_capabilities = technical_capabilities or []
        self.certifications = certifications or []
        self.licenses = licenses or []
        self.state = state
        self.city = city


def test_company_matching():
    print("\n[4] Company matching")

    # parse helpers
    check(parse_inr_crore("₹60 Crore") == 60.0,      "parse_inr_crore '₹60 Crore' -> 60")
    check(parse_inr_crore("₹2 Crore") == 2.0,        "parse_inr_crore '₹2 Crore' -> 2")
    check(parse_inr_crore("₹50 Lakh") == 0.5,        "parse_inr_crore '₹50 Lakh' -> 0.5")
    check(parse_inr_crore(None) is None,              "parse_inr_crore None -> None")
    check(parse_years("7 years") == 7.0,              "parse_years '7 years' -> 7.0")
    check(parse_years("12 Yrs") == 12.0,              "parse_years '12 Yrs' -> 12.0")
    check(parse_years(None) is None,                  "parse_years None -> None")

    # MATCH: company 120Cr > requirement 60Cr
    company = _FakeCompany(
        annual_turnover=120.0,
        experience_years=12,
        technical_capabilities=["Road Construction", "Highway Works"],
        certifications=["ISO 9001"],
        licenses=["Class-I Contractor License"],
        state="Tamil Nadu",
    )
    tender_info = {
        "minimum_turnover": "₹60 Crore",
        "minimum_experience": "7 years",
        "state": "Tamil Nadu",
    }
    result = CompanyMatcher.match_company_to_tender(company, tender_info)
    check(result["categories"]["turnover"]["status"] == "MATCH",
          f"Turnover MATCH (120≥60): {result['categories']['turnover']['status']}")
    check(result["categories"]["experience"]["status"] == "MATCH",
          f"Experience MATCH (12≥7): {result['categories']['experience']['status']}")
    check(result["overall_status"] in ("MATCH", "PARTIAL MATCH"),
          f"Overall reasonable status: {result['overall_status']}")

    # MISMATCH: company 30Cr < requirement 60Cr
    weak_company = _FakeCompany(annual_turnover=30.0, experience_years=12)
    r2 = CompanyMatcher.match_company_to_tender(weak_company, tender_info)
    check(r2["categories"]["turnover"]["status"] == "MISMATCH",
          f"Turnover MISMATCH (30<60): {r2['categories']['turnover']['status']}")

    # No company → INSUFFICIENT
    r3 = CompanyMatcher.match_company_to_tender(None, tender_info)
    check(r3["overall_status"] == "INSUFFICIENT COMPANY INFORMATION",
          "No company → INSUFFICIENT COMPANY INFORMATION")

    # Company with turnover but no experience data → should not return blanket INSUFFICIENT
    partial = _FakeCompany(annual_turnover=120.0, experience_years=None)
    r4 = CompanyMatcher.match_company_to_tender(partial, tender_info)
    check(r4["categories"]["experience"]["status"] == "INSUFFICIENT COMPANY INFORMATION",
          "Experience INSUFFICIENT when not set")
    check(r4["categories"]["turnover"]["status"] == "MATCH",
          "Turnover MATCH even when experience missing")


# ─────────────────────────────────────────────────────────────────────────────
# 5. Suitability Scoring
# ─────────────────────────────────────────────────────────────────────────────

def test_suitability_scoring():
    print("\n[5] Suitability scoring — deterministic weights")

    # Full match scenario
    perfect_match = {
        "overall_status": "MATCH",
        "categories": {
            "turnover":      {"status": "MATCH",   "reason": "Turnover ok"},
            "experience":    {"status": "MATCH",   "reason": "Experience ok"},
            "technical":     {"status": "MATCH",   "reason": "Technical ok"},
            "certifications":{"status": "MATCH",   "reason": "Certs ok"},
            "licenses":      {"status": "MATCH",   "reason": "Lic ok"},
            "location":      {"status": "MATCH",   "reason": "Location ok"},
        }
    }
    risks = []
    missing = []
    score = SuitabilityScorer.calculate_suitability_score(perfect_match, risks, missing)

    check(score["overall_score"] > 0,                          "Score > 0")
    check(score["overall_score"] <= 100,                       f"Score <= 100: {score['overall_score']}")
    check(score["eligibility_score"] <= 25,                    f"Eligibility <= 25: {score['eligibility_score']}")
    check(score["technical_score"] <= 20,                      f"Technical <= 20: {score['technical_score']}")
    check(score["financial_score"] <= 20,                      f"Financial <= 20: {score['financial_score']}")
    check(score["experience_score"] <= 15,                     f"Experience <= 15: {score['experience_score']}")
    check(score["timeline_score"] <= 10,                       f"Timeline <= 10: {score['timeline_score']}")
    check(score["risk_score"] <= 10,                           f"Risk <= 10: {score['risk_score']}")
    check(len(score["score_breakdown"]) == 6,                  f"6 breakdown items: {len(score['score_breakdown'])}")

    theoretical_max = 25 + 20 + 20 + 15 + 10 + 10
    check(score["overall_score"] <= theoretical_max,           f"Score <= theoretical max {theoretical_max}")

    # All MISMATCHes → score should be low
    mismatch = {
        "overall_status": "MISMATCH",
        "categories": {
            "turnover":      {"status": "MISMATCH", "reason": "Below requirement"},
            "experience":    {"status": "MISMATCH", "reason": "Below requirement"},
            "technical":     {"status": "MISMATCH", "reason": "No match"},
            "certifications":{"status": "NOT IDENTIFIED", "reason": ""},
            "licenses":      {"status": "NOT IDENTIFIED", "reason": ""},
            "location":      {"status": "NOT IDENTIFIED", "reason": ""},
        }
    }
    bad_score = SuitabilityScorer.calculate_suitability_score(mismatch, [], [])
    check(bad_score["overall_score"] < 50,                     f"MISMATCH score < 50: {bad_score['overall_score']}")


# ─────────────────────────────────────────────────────────────────────────────
# 6. Missing Information Engine
# ─────────────────────────────────────────────────────────────────────────────

def test_missing_info_engine():
    print("\n[6] Missing information engine")

    # Nothing provided → all 16 fields missing
    empty = {}
    missing = MissingInfoEngine.detect_missing_information(empty)
    check(len(missing) >= 14,          f"Empty input → >= 14 missing items: {len(missing)} found")

    # Partial tender — some fields still missing
    partial = {
        "tender_number": "NIT-001",
        "issuing_authority": "NHAI",
        "estimated_cost": "₹100 Crore",
        "emd_amount": "₹2 Crore",
        "tender_fee": "₹25,000",
        "performance_security": "5% of contract value",
        "submission_deadline": "15.09.2024",
        "bid_opening_date": "20.09.2024",
        "project_duration": "18 months",
        "minimum_turnover": "₹60 Crore",
        "minimum_experience": "7 years",
        # required_documents, scope_of_work, payment_terms, LD, warranty all missing
    }
    missing2 = MissingInfoEngine.detect_missing_information(partial)
    check(len(missing2) > 0,           f"Partial tender still has missing items: {len(missing2)}")
    # Check payment_terms is flagged
    payment_missing = any("payment" in m.lower() for m in missing2)
    check(payment_missing,             "Payment Terms flagged as missing")

    # Fully populated minimum set — should have fewer missing items
    full = {
        "tender_number": "NIT-001",
        "issuing_authority": "NHAI",
        "estimated_cost": "₹100 Crore",
        "emd_amount": "₹2 Crore",
        "tender_fee": "₹25,000",
        "performance_security": "5% of contract value",
        "submission_deadline": "15.09.2024",
        "bid_opening_date": "20.09.2024",
        "project_duration": "18 months",
        "minimum_turnover": "₹60 Crore",
        "minimum_experience": "7 years",
        "required_documents": ["PAN Card", "Audited Statements"],
        "payment_terms": "30% mobilisation advance, balance on milestones",
        "scope_of_work": ["Construction of 4-lane highway"],
        "liquidated_damages": "0.5% per week",
        "defect_liability_period": "2 years",
    }
    missing3 = MissingInfoEngine.detect_missing_information(full)
    check(len(missing3) == 0,          f"All critical fields provided → 0 missing: {len(missing3)} found: {missing3}")


# ─────────────────────────────────────────────────────────────────────────────
# 7. Checklist Structure
# ─────────────────────────────────────────────────────────────────────────────

def test_checklist_structure():
    print("\n[7] Checklist structure validation")

    # Trigger fallback checklist via validate_and_clean_analysis
    result = validate_and_clean_analysis({}, {
        "estimated_cost": "₹100 Crore",
        "emd_amount": "₹2 Crore",
        "tender_fee": "₹25,000",
        "minimum_turnover": "₹60 Crore",
    })
    checklist = result.get("bid_checklist", [])
    check(len(checklist) == 16,        f"Default checklist has 16 items: {len(checklist)}")

    for item in checklist:
        check(isinstance(item, dict),          f"Item is dict: {item.get('task', 'unknown')[:30]}")
        if isinstance(item, dict):
            check("task" in item,              f"  has 'task': {item.get('task', '')[:30]}")
            check("status" in item,            f"  has 'status': {item.get('task', '')[:30]}")
            check("priority" in item,          f"  has 'priority': {item.get('task', '')[:30]}")

    # All default status = "Pending"
    pending_count = sum(1 for i in checklist if isinstance(i, dict) and i.get("status") == "Pending")
    check(pending_count == 16,         f"All 16 items default to Pending: {pending_count}")


# ─────────────────────────────────────────────────────────────────────────────
# 8. LLM Alias Normalization
# ─────────────────────────────────────────────────────────────────────────────

def test_alias_normalization():
    print("\n[8] LLM field alias normalization")

    raw_llm_json = {
        "TENDERINFO": {
            "TENDERTYPE": "Solar Power Plant - EPC & O&M",
            "EMPLOYER": "Sample Public Sector Energy Authority",
            "PROJECTCAPACITY": "25 MW Solar PV Plant",
            "ESTIMATEDVALUE": "110 Crore Rs.",
            "IMPLEMENTATIONPERIOD": "18 Months",
            "O&MPERIOD": "5 Years"
        },
        "tender_overview": {
            "title": "25 MW Grid Connected Solar PV Power Project",
            "issuing_authority": "Not identified",
            "location": "Tamil Nadu"
        },
        "financial_details": {
            "estimated_cost": "Not identified",
            "bid_amount": "110 Crore"
        }
    }
    extracted_info = {}

    cleaned = validate_and_clean_analysis(raw_llm_json, extracted_info)

    ov = cleaned.get("tender_overview", {})
    fin = cleaned.get("financial_details", {})

    check(fin.get("estimated_cost") == "₹110 Crore", f"ESTIMATEDVALUE '110 Crore Rs.' normalized to '₹110 Crore': {fin.get('estimated_cost')}")
    check(ov.get("duration") == "18 Months", f"IMPLEMENTATIONPERIOD '18 Months' normalized to duration '18 Months': {ov.get('duration')}")
    check(ov.get("issuing_authority") == "Sample Public Sector Energy Authority", f"EMPLOYER normalized to issuing_authority: {ov.get('issuing_authority')}")
    check(extracted_info.get("project_capacity") == "25 MW Solar PV Plant", f"PROJECTCAPACITY normalized: {extracted_info.get('project_capacity')}")
    check(extracted_info.get("o_and_m_period") == "5 Years", f"O&MPERIOD normalized: {extracted_info.get('o_and_m_period')}")
    check("TENDERINFO" not in cleaned, "Unconnected TENDERINFO section stripped to avoid duplicate contradictory reports")
    check("Not identified" in str(fin.get("bid_amount")), "bid_amount strictly set to Not identified")


# ─────────────────────────────────────────────────────────────────────────────
# 9. Mandatory Test 35: Deterministic Value Survives LLM Null
# ─────────────────────────────────────────────────────────────────────────────

def test_deterministic_survives_llm_null():
    print("\n[9] Deterministic value survives LLM null")

    raw_pdf_extracted_info = {
        "estimated_cost": "Rs. 110 Crore",
        "tender_number": "IT/2026/ERP/001",
        "submission_deadline": "30/09/2026"
    }
    llm_returned_json = {
        "financial_details": {"estimated_cost": None},
        "tender_overview": {"tender_number": None},
        "important_dates": {"submission_deadline": None}
    }

    cleaned = validate_and_clean_analysis(llm_returned_json, raw_pdf_extracted_info)

    fin = cleaned.get("financial_details", {})
    ov = cleaned.get("tender_overview", {})
    dates = cleaned.get("important_dates", {})

    check(fin.get("estimated_cost") == "Rs. 110 Crore", f"Deterministic estimated_cost 'Rs. 110 Crore' survives LLM null: {fin.get('estimated_cost')}")
    check(ov.get("tender_number") == "IT/2026/ERP/001", f"Deterministic tender_number 'IT/2026/ERP/001' survives LLM null: {ov.get('tender_number')}")
    check(dates.get("submission_deadline") == "30/09/2026", f"Deterministic deadline survives LLM null: {dates.get('submission_deadline')}")


# ─────────────────────────────────────────────────────────────────────────────
# 10. Mandatory Test 36: ISO Date Normalization Helper
# ─────────────────────────────────────────────────────────────────────────────

def test_date_normalization_helper():
    print("\n[10] ISO Date Normalization Helper")

    from app.utils.tender.information_extractor import normalize_date_iso

    check(normalize_date_iso("30/09/2026") == "2026-09-30", f"30/09/2026 -> {normalize_date_iso('30/09/2026')}")
    check(normalize_date_iso("15 September 2026") == "2026-09-15", f"15 September 2026 -> {normalize_date_iso('15 September 2026')}")
    check(normalize_date_iso("2026-10-25") == "2026-10-25", f"2026-10-25 -> {normalize_date_iso('2026-10-25')}")


# ─────────────────────────────────────────────────────────────────────────────
# 11. Mandatory Test 37: Company Matcher Null Requirement = NOT IDENTIFIED
# ─────────────────────────────────────────────────────────────────────────────

def test_company_matcher_null_requirement():
    print("\n[11] Company Matcher Null Requirement Handling")

    class MockCompany:
        annual_turnover = 100.0  # 100 Crore
        experience_years = 10
        technical_capabilities = ["Software Development", "ERP Systems"]
        certifications = ["ISO 9001"]
        licenses = []
        state = "Karnataka"
        city = "Bengaluru"

    tender_info_missing_turnover = {
        "minimum_turnover": None,
        "minimum_experience": "5 years",
        "title": "Development of Enterprise Software System"
    }

    match_result = CompanyMatcher.match_company_to_tender(MockCompany(), tender_info_missing_turnover)
    turnover_status = match_result["categories"]["turnover"]["status"]

    check(turnover_status == "NOT IDENTIFIED", f"Missing tender turnover requirement results in NOT IDENTIFIED, not MISMATCH: {turnover_status}")


# ─────────────────────────────────────────────────────────────────────────────
# 12. Mandatory Test 38: Domain Taxonomy Classification
# ─────────────────────────────────────────────────────────────────────────────

def test_domain_taxonomy_classification():
    print("\n[12] Multi-Domain Classification")

    class MockCompany:
        annual_turnover = 50.0
        experience_years = 5
        technical_capabilities = ["Software Development", "Database Management", "ERP Systems"]
        certifications = []
        licenses = []
        state = "Maharashtra"
        city = "Mumbai"

    it_tender = {"title": "Development and implementation of Enterprise Resource Planning ERP system"}
    it_match = CompanyMatcher.match_company_to_tender(MockCompany(), it_tender)
    check(it_match["categories"]["technical"]["status"] in ("MATCH", "PARTIAL MATCH"), f"IT Tender matched correctly with IT Company: {it_match['categories']['technical']['status']}")

    solar_company = MockCompany()
    solar_company.technical_capabilities = ["Solar PV Installation", "Renewable Energy Power Plant"]
    solar_tender = {"title": "25 MW Grid Connected Solar PV Power Plant"}
    solar_match = CompanyMatcher.match_company_to_tender(solar_company, solar_tender)
    check(solar_match["categories"]["technical"]["status"] in ("MATCH", "PARTIAL MATCH"), f"Solar Tender matched correctly with Solar Company: {solar_match['categories']['technical']['status']}")


# ─────────────────────────────────────────────────────────────────────────────
# 13. Mandatory Test 39: Real Uploaded PDF Tender Extraction
# ─────────────────────────────────────────────────────────────────────────────

def test_real_uploaded_pdf_extraction():
    print("\n[13] Real Uploaded PDF Tender Extraction")
    import os
    from app.utils.pdf_extractor import extract_pdf_content
    from app.utils.tender.information_extractor import extract_tender_information

    pdf_path = "uploads/Tendernotice_1 (1).pdf"
    if not os.path.exists(pdf_path):
        pdf_path = "backend/uploads/Tendernotice_1 (1).pdf"

    if os.path.exists(pdf_path):
        res = extract_pdf_content(pdf_path)
        info = extract_tender_information(res["full_text"], res["pages"])
        t_num = info.get("tender_number") or ""
        check("NH-754K" in t_num, f"Real PDF tender_number extracted: {t_num}")
        auth = info.get("issuing_authority") or ""
        check("Ministry of Road Transport" in auth or "Government" in auth, f"Real PDF issuing_authority extracted: {auth}")
        check(info.get("estimated_cost") == "₹650 Crore", f"Real PDF estimated_cost extracted: {info.get('estimated_cost')}")
        check(info.get("verification_status") == "VERIFIED", f"Real PDF verification_status: {info.get('verification_status')}")
    else:
        print(f"Skipping PDF file check: {pdf_path} not found")


def test_structure_analyzer_toc_and_signatures():
    print("\n[14] Structure Analyzer TOC & Signature Noise Filtering")
    from app.utils.tender.structure_analyzer import is_toc_page, is_digital_signature_noise

    toc_text = "Table of Contents\n1 Notice Inviting Tender ........ 2\n2 Scope of Work ........ 15\n3 Eligibility Criteria ........ 22"
    check(is_toc_page(toc_text, 1) is True, "TOC page correctly detected")

    sig_text = "Digitally signed by: eProcure\nReason: Tender Submission\nLocation: eProcure-EPROC"
    check(is_digital_signature_noise(sig_text) is True, "Digital signature noise correctly detected")


def test_tender_number_boundary_stripping():
    print("\n[15] Tender Number Boundary Stripping")
    from app.utils.tender.information_extractor import validate_tender_number

    raw_val = "NHAI/2026/HO-KR/001. Status: Open"
    clean_val = validate_tender_number(raw_val)
    check(clean_val == "NHAI/2026/HO-KR/001", f"Tender number boundary stripped correctly: {clean_val}")


def test_title_candidate_scoring():
    print("\n[16] Title Candidate Scoring Engine")
    from app.utils.tender.information_extractor import score_title_candidates

    text = "DISCLAIMER: The clauses and annexure schedules appear in the body of the document...\n\nName of Work: Construction of 4-Lane Highway Stretch from Hosur to Krishnagiri on EPC Mode"
    best_title, pg, src = score_title_candidates(text)
    check(best_title is not None and "Construction of 4-Lane Highway" in best_title, f"Title scoring picked genuine title over disclaimer: {best_title}")


# ─────────────────────────────────────────────────────────────────────────────
# Runner
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    test_suspicious_value()
    test_financial_extraction()
    test_ai_garbage_rejection()
    test_company_matching()
    test_suitability_scoring()
    test_missing_info_engine()
    test_checklist_structure()
    test_alias_normalization()
    test_deterministic_survives_llm_null()
    test_date_normalization_helper()
    test_company_matcher_null_requirement()
    test_domain_taxonomy_classification()
    test_real_uploaded_pdf_extraction()
    test_structure_analyzer_toc_and_signatures()
    test_tender_number_boundary_stripping()
    test_title_candidate_scoring()

    print(f"\n{'='*60}")
    print(f"Results: {PASSED}/{TOTAL} tests passed")
    if PASSED == TOTAL:
        print("ALL TESTS PASSED")
    else:
        print(f"FAILED: {TOTAL - PASSED} test(s)")
        sys.exit(1)


