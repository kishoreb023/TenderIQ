import pytest
from app.utils.tender.structure_analyzer import is_toc_page
from app.utils.tender.information_extractor import score_title_candidates, is_invalid_title, extract_tender_information
from app.services.missing_info_engine import MissingInfoEngine
from app.services.company_matcher import CompanyMatcher
from app.services.suitability_scorer import SuitabilityScorer
from app.models.company import Company


def test_is_invalid_title_filters_noise():
    """Verify that corruptions like 'ment.', 'Volume', 'Section' are strictly rejected."""
    assert is_invalid_title("ment.") is True
    assert is_invalid_title("entitlement.") is True
    assert is_invalid_title("Volume") is True
    assert is_invalid_title("Section") is True
    assert is_invalid_title("Table of Contents") is True
    assert is_invalid_title("Construction of 4-Lane Highway from Hosur to Krishnagiri") is False


def test_toc_page_filter_preserves_schedule_index():
    """Verify that schedule/index pages like 'IMPORTANT DATES — MASTER INDEX' are NOT flagged as TOC."""
    schedule_page_text = "SECTION I: NOTICE INVITING TENDER\nIMPORTANT DATES — MASTER INDEX\nSubmission Deadline: 15 Sep 2026\nOpening Date: 16 Sep 2026"
    assert is_toc_page(schedule_page_text, page_num=2) is False

    actual_toc_text = "TABLE OF CONTENTS\n1. Section I - NIT ......... Page 5\n2. Section II - ITB ......... Page 12"
    assert is_toc_page(actual_toc_text, page_num=2) is True


def test_missing_info_engine_evaluation():
    """Verify that missing_info_engine evaluates structured fields directly."""
    tender_info = {
        "tender_number": "NHAI/2026/001",
        "submission_deadline": None,  # Missing
        "estimated_cost": "₹850 Crore"
    }
    extracted_text = "The submission deadline for this tender will be published in addendum."
    missing = MissingInfoEngine.detect_missing_information(tender_info, extracted_text)
    
    # Should flag submission deadline as missing even if keyword is present in text
    deadline_flagged = any("Submission Deadline" in item for item in missing)
    assert deadline_flagged is True


def test_company_matcher_prevents_corrupted_title_mismatch():
    """Verify that corrupted scope/title does not trigger false technical mismatch."""
    company = Company(
        id=1,
        name="BuildCorp",
        annual_turnover=500.0,
        experience_years=10,
        technical_capabilities=["Roads & Highways"]
    )
    corrupted_tender_info = {
        "title": "ment.",
        "minimum_turnover": "100 Crore",
        "minimum_experience": "5 Years"
    }
    match = CompanyMatcher.match_company_to_tender(company, corrupted_tender_info)
    assert match["categories"]["technical"]["status"] == "NOT IDENTIFIED"


def test_suitability_scorer_timeline_sync():
    """Verify that Timeline Feasibility score accurately reflects extracted deadlines."""
    company_match = {
        "categories": {
            "turnover": {"status": "MATCH", "reason": "OK"},
            "experience": {"status": "MATCH", "reason": "OK"},
            "technical": {"status": "MATCH", "reason": "OK"},
            "certifications": {"status": "MATCH", "reason": "OK"}
        }
    }
    tender_info_with_deadline = {
        "submission_deadline": "15 September 2026 at 15:00 IST"
    }
    score = SuitabilityScorer.calculate_suitability_score(
        company_match=company_match,
        risks=[],
        missing_info=[],
        tender_info=tender_info_with_deadline
    )
    assert score["timeline_score"] == 10
    assert "15 September 2026" in score["score_breakdown"][4]["explanation"]
