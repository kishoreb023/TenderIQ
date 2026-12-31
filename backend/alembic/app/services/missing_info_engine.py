import re
from typing import Any, Dict, List, Optional
from app.schemas.canonical_fact_store import CanonicalTenderStore, FactStatus


class MissingInfoEngine:

    @staticmethod
    def detect_missing_information(
        tender_info: dict,
        extracted_text: str = "",
        canonical_store: Optional[CanonicalTenderStore] = None
    ) -> list[str]:
        """
        Checks critical tender parameters against canonical tender store and structured extraction directly.
        Ensures NO false positive missing warnings when a parameter is identified.
        """
        missing = []
        raw_text_lower = (extracted_text or "").lower()

        def _get_field_status_and_val(field_name: str, keys: tuple) -> tuple[bool, str | None]:
            # 1. Check canonical store if provided
            if canonical_store:
                fact = canonical_store.get_fact(field_name)
                if fact and fact.status == FactStatus.IDENTIFIED and fact.value:
                    return True, fact.value

            # 2. Check top-level & nested tender_info
            for k in keys:
                v = tender_info.get(k)
                if v is not None:
                    s = str(v).strip().lower()
                    if s and s not in ("none", "null", "not identified", "not clearly identified", "n/a", "0", ""):
                        return True, str(v).strip()
                for section in ("financial_details", "eligibility", "important_dates", "tender_overview", "technical_requirements", "details"):
                    sub = tender_info.get(section)
                    if isinstance(sub, dict):
                        v2 = sub.get(k)
                        if v2 is not None:
                            s2 = str(v2).strip().lower()
                            if s2 and s2 not in ("none", "null", "not identified", "not clearly identified", "n/a", "0", ""):
                                return True, str(v2).strip()
            return False, None

        def _has_text_pattern(pattern: str) -> bool:
            if not raw_text_lower:
                return False
            return bool(re.search(pattern, raw_text_lower, re.IGNORECASE))

        def check_field(field_name: str, keys: tuple, text_pat: str, missing_label: str):
            found, val = _get_field_status_and_val(field_name, keys)
            if not found:
                if _has_text_pattern(text_pat):
                    missing.append(f"{missing_label} (Unclarified / Extraction incomplete in document)")
                else:
                    missing.append(f"{missing_label} (Not present in document)")

        # 1. Tender / NIT Reference Number
        check_field("tender_number", ("tender_number", "nit_number", "tender_reference_number"),
                    r"\bnit\b|tender\s+(?:no|number|ref)", "Tender / NIT Reference Number")

        # 2. Issuing Authority
        check_field("issuing_authority", ("issuing_authority", "department", "client", "organisation"),
                    r"issuing\s+authority|department|client|employer|pwd|nhai", "Issuing Authority / Client organisation name")

        # 3. Estimated / Tender Value
        check_field("estimated_cost", ("estimated_cost", "project_cost", "estimated_cost_cr", "tender_value", "contract_value"),
                    r"estimated\s+(?:cost|value|amount)|tender\s+value", "Estimated Tender Value / Project Cost")

        # 4. EMD / Earnest Money Deposit
        check_field("emd_amount", ("emd_amount", "bid_security", "earnest_money", "emd"),
                    r"\bemd\b|earnest\s+money|bid\s+security", "EMD / Earnest Money Deposit amount")

        # 5. Tender Fee
        check_field("tender_fee", ("tender_fee", "processing_fee"),
                    r"tender\s+fee|document\s+fee|processing\s+fee", "Tender Fee / Document Fee amount")

        # 6. Performance Security
        check_field("performance_security", ("performance_security", "performance_guarantee", "security_deposit"),
                    r"performance\s+(?:security|guarantee)|security\s+deposit", "Performance Security / Bank Guarantee terms")

        # 7. Bid Submission Deadline
        check_field("submission_deadline", ("submission_deadline", "bid_end_date"),
                    r"submission\s+(?:deadline|end\s+date)|last\s+date\s+for\s+submission", "Bid Submission Deadline")

        # 8. Bid Opening Date
        check_field("bid_opening_date", ("bid_opening_date", "technical_bid_opening_date", "technical_bid_opening", "financial_bid_opening_date"),
                    r"bid\s+opening|opening\s+date", "Bid Opening Date")

        # 9. Project Duration
        check_field("project_duration", ("project_duration", "completion_period", "duration"),
                    r"completion\s+period|project\s+duration|contract\s+period", "Project Completion Period / Contract Duration")

        # 10. Minimum Annual Turnover
        check_field("minimum_turnover", ("minimum_turnover", "average_turnover"),
                    r"minimum\s+(?:annual\s+)?turnover|average\s+(?:annual\s+)?turnover", "Minimum Annual Turnover eligibility requirement")

        # 11. Minimum Experience
        check_field("minimum_experience", ("minimum_experience", "similar_work_experience", "experience"),
                    r"minimum\s+experience|years?\s+experience", "Minimum Experience / Similar Work Experience requirement")

        # 12. Scope of Work / Technical Requirements
        scope_found, scope_val = _get_field_status_and_val("scope_of_work", ("scope_of_work", "work_scope", "title"))
        if not scope_found:
            if _has_text_pattern(r"scope\s+of\s+work|name\s+of\s+work|description\s+of\s+work"):
                missing.append("Scope of Work / Technical Requirements (Unclarified in document)")
            else:
                missing.append("Scope of Work / Technical Requirements (Not present in document)")

        # 13. Required Documents
        docs = tender_info.get("required_documents", [])
        if canonical_store and canonical_store.required_documents.status == FactStatus.IDENTIFIED:
            docs = canonical_store.required_documents.value or docs
        if not docs or (isinstance(docs, list) and len(docs) == 0):
            if _has_text_pattern(r"required\s+documents|list\s+of\s+documents|documents?\s+to\s+be\s+submitted"):
                missing.append("List of Required Documents for bid submission (Unclarified in document)")
            else:
                missing.append("List of Required Documents for bid submission (Not present in document)")

        # 14. Payment Terms
        check_field("payment_terms", ("payment_terms",),
                    r"payment\s+terms|milestone|running\s+bill|ra\s+bill", "Payment Terms / Milestone-based payment schedule")

        # 15. Liquidated Damages
        check_field("liquidated_damages", ("liquidated_damages", "ld_clause", "penalty_clause"),
                    r"liquidated\s+damages|ld\s+clause|penalty\s+for\s+delay", "Liquidated Damages (LD) / Penalty clause details")

        # 16. Defect Liability Period (DLP)
        check_field("defect_liability_period", ("defect_liability_period", "dlp", "warranty_period", "warranty"),
                    r"defect\s+liability|warranty\s+period|maintenance\s+period", "Warranty / Defect Liability Period")

        return missing


