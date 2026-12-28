import pytest
from app.schemas.canonical_fact_store import CanonicalTenderStore, FactStatus, ExtractionMethod
from app.utils.tender.information_extractor import build_canonical_tender_store
from app.services.suitability_scorer import SuitabilityScorer
from app.services.missing_info_engine import MissingInfoEngine
from app.services.risk_engine import RiskEngine
from app.services.company_matcher import CompanyMatcher


def test_canonical_tender_store_construction():
    info = {
        "tender_number": "NIT-2026-99",
        "title": "Construction of 4-Lane Highway from Hosur to Krishnagiri",
        "issuing_authority": "NHAI",
        "estimated_cost": "₹425 Crore",
        "submission_deadline": "2026-10-15",
        "minimum_turnover": "₹150 Crore",
        "minimum_experience": "10 Years",
        "defect_liability_period": "24 Months",
        "liquidated_damages": "0.05% per day",
        "sources": {
            "tender_number": {"value": "NIT-2026-99", "page": 1, "source_text": "NIT No: NIT-2026-99"},
            "title": {"value": "Construction of 4-Lane Highway", "page": 1, "source_text": "Title: Construction of 4-Lane Highway"},
            "estimated_cost": {"value": "₹425 Crore", "page": 2, "source_text": "Estimated Cost: Rs. 425 Crore"}
        }
    }
    store = build_canonical_tender_store(info)
    assert store.tender_number.status == FactStatus.IDENTIFIED
    assert store.tender_number.value == "NIT-2026-99"
    assert store.tender_number.source_page == 1
    assert store.title.status == FactStatus.IDENTIFIED
    assert store.defect_liability_period.status == FactStatus.IDENTIFIED
    assert store.defect_liability_period.value == "24 Months"


def test_suitability_scorer_identity():
    company_match = {
        "overall_status": "MISMATCH",
        "categories": {
            "turnover": {"status": "MISMATCH", "reason": "Turnover is ₹120 Cr vs ₹425 Cr required"},
            "experience": {"status": "MATCH", "reason": "12 years experience"},
            "technical": {"status": "MATCH", "reason": "Capabilities match"},
            "certifications": {"status": "MATCH", "reason": "ISO 9001"},
        }
    }
    risks = [
        {"risk": "LD clause", "severity": "High", "reason": "0.05% per day", "source_page": 2}
    ]
    missing_info = []
    tender_info = {
        "submission_deadline": "2026-10-15"
    }

    result = SuitabilityScorer.calculate_suitability_score(company_match, risks, missing_info, tender_info)
    
    overall = result["overall_score"]
    breakdown = result["score_breakdown"]
    sum_components = round(sum(item["score"] for item in breakdown), 1)

    assert overall == sum_components, f"Overall score ({overall}) must equal sum of component scores ({sum_components})"


def test_missing_info_no_false_positives():
    info = {
        "tender_number": "NIT-2026-99",
        "title": "Construction of 4-Lane Highway",
        "issuing_authority": "NHAI",
        "estimated_cost": "₹425 Crore",
        "submission_deadline": "2026-10-15",
        "bid_opening_date": "2026-10-16",
        "project_duration": "24 Months",
        "minimum_turnover": "₹150 Crore",
        "minimum_experience": "10 Years",
        "defect_liability_period": "24 Months",
        "liquidated_damages": "0.05% per day",
        "required_documents": ["PAN", "GST", "Audited Financials"],
        "payment_terms": "Milestone based"
    }
    store = build_canonical_tender_store(info)
    raw_text = "Defect liability period is 24 months. Liquidated damages shall be 0.05% per day."

    missing = MissingInfoEngine.detect_missing_information(info, extracted_text=raw_text, canonical_store=store)

    # defect_liability_period, liquidated_damages, payment_terms, title/scope should NOT be flagged missing
    for item in missing:
        assert "Defect Liability" not in item
        assert "Liquidated Damages" not in item
        assert "Payment Terms" not in item


def test_risk_engine_canonical_tracing():
    info = {
        "liquidated_damages": "0.05% per day",
        "defect_liability_period": "12 Months",
        "emd_amount": "₹2.5 Crore",
        "performance_security": "5% Bank Guarantee",
        "submission_deadline": "2026-10-15",
        "sources": {
            "liquidated_damages": {"value": "0.05% per day", "page": 4, "source_text": "LD 0.05% per day"}
        }
    }
    store = build_canonical_tender_store(info)
    risks = RiskEngine.analyze_risks(info, extracted_text="", canonical_store=store)
    
    ld_risk = next((r for r in risks if "Liquidated" in r["risk"]), None)
    assert ld_risk is not None
    assert ld_risk["source_page"] == 4
