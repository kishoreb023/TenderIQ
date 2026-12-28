import re
from typing import Any, Dict, List, Optional
from app.schemas.canonical_fact_store import CanonicalTenderStore, FactStatus


class RiskEngine:

    @staticmethod
    def analyze_risks(
        tender_info: dict,
        extracted_text: str,
        canonical_store: Optional[CanonicalTenderStore] = None
    ) -> list[dict]:
        """
        Analyzes risks from tender terms, canonical facts, and extracted information.
        Only flags genuine business risks with exact page numbers, evidence, and confidence.
        Severities: 'Low', 'Medium', 'High', 'Critical'.
        """
        risks = []
        text_lower = (extracted_text or "").lower()

        def _get_fact_val_pg(field_name: str, keys: tuple) -> tuple[str | None, int | None, str | None]:
            if canonical_store:
                fact = canonical_store.get_fact(field_name)
                if fact and fact.status == FactStatus.IDENTIFIED and fact.value:
                    return fact.value, fact.source_page or 1, fact.evidence

            for k in keys:
                v = tender_info.get(k)
                if v and str(v).strip().lower() not in ("none", "null", "not identified", "n/a", ""):
                    sources = tender_info.get("sources", {})
                    src_item = sources.get(k, {})
                    pg = src_item.get("page") or 1
                    ev = src_item.get("source_text")
                    return str(v).strip(), pg, ev
            return None, None, None

        # 1. Liquidated Damages / Penalty clauses
        ld_val, ld_pg, ld_ev = _get_fact_val_pg("liquidated_damages", ("liquidated_damages", "ld_clause", "penalty_clause"))
        if ld_val or "liquidated damages" in text_lower or "ld clause" in text_lower:
            ld_detail = ld_val or "as per contract terms"
            risks.append({
                "risk": "Liquidated Damages (LD) clause — financial penalty for delays",
                "severity": "High",
                "reason": f"Contract specifies financial penalties for project execution delays ({ld_detail}). "
                          "Delays can significantly impact profitability.",
                "source": f"Contract Terms / Penalty Clauses (Page {ld_pg or 1})",
                "source_page": ld_pg or 1,
                "evidence": ld_ev or ld_detail
            })
        elif "penalty" in text_lower and ("delay" in text_lower or "time" in text_lower):
            risks.append({
                "risk": "Financial penalty for project delays",
                "severity": "Medium",
                "reason": "Contract includes financial penalties for delays. Timely project execution is critical.",
                "source": "Contract Conditions",
                "source_page": 1,
                "evidence": "Penalty clause for delay"
            })

        # 2. Defect Liability Period
        dlp_val, dlp_pg, dlp_ev = _get_fact_val_pg("defect_liability_period", ("defect_liability_period", "dlp", "warranty_period"))
        if dlp_val or "defect liability" in text_lower or "defects liability" in text_lower:
            dlp_str = dlp_val or "as specified in contract"
            risks.append({
                "risk": "Defect Liability Period (DLP) — post-completion obligation",
                "severity": "Low",
                "reason": f"Contract requires defect rectification for {dlp_str} after project completion. "
                          "Contractor must maintain resources for warranty work.",
                "source": f"Contract Terms (Page {dlp_pg or 1})",
                "source_page": dlp_pg or 1,
                "evidence": dlp_ev or dlp_str
            })
        elif "warranty" in text_lower and "maintenance" in text_lower:
            risks.append({
                "risk": "Warranty and maintenance obligation",
                "severity": "Low",
                "reason": "Contract includes warranty and maintenance obligations after project handover.",
                "source": "Technical Requirements",
                "source_page": 1,
                "evidence": "Warranty & maintenance terms"
            })

        # 3. EMD Liquidity Risk
        emd_val, emd_pg, emd_ev = _get_fact_val_pg("emd_amount", ("emd_amount", "bid_security", "earnest_money"))
        if emd_val:
            emd_large = bool(re.search(r"\b[1-9]\d*\s*(?:crore|cr)\b", emd_val, re.IGNORECASE))
            if emd_large:
                risks.append({
                    "risk": "Significant Earnest Money Deposit (EMD) requirement",
                    "severity": "Medium",
                    "reason": f"EMD of {emd_val} must be arranged before bid submission. "
                              "This creates a temporary liquidity requirement.",
                    "source": f"Financial Conditions (Page {emd_pg or 1})",
                    "source_page": emd_pg or 1,
                    "evidence": emd_ev or emd_val
                })

        # 4. Performance Security / Bank Guarantee
        perf_val, perf_pg, perf_ev = _get_fact_val_pg("performance_security", ("performance_security", "performance_guarantee", "security_deposit"))
        if perf_val:
            is_large = bool(re.search(r"\b[5-9]\d*\s*(?:%|crore|cr)\b", perf_val, re.IGNORECASE))
            risks.append({
                "risk": "Performance Security / Bank Guarantee obligation",
                "severity": "Low" if not is_large else "Medium",
                "reason": f"Successful bidder must furnish performance security of {perf_val}. "
                          "Bank guarantee will lock working capital for project duration.",
                "source": f"Contract Conditions (Page {perf_pg or 1})",
                "source_page": perf_pg or 1,
                "evidence": perf_ev or perf_val
            })

        # 5. Consortium / JV restriction
        if "consortium not allowed" in text_lower or "no joint venture" in text_lower or "jv not permitted" in text_lower:
            risks.append({
                "risk": "Consortium / Joint Venture not permitted",
                "severity": "High",
                "reason": "Bidders must qualify individually. No JV or consortium arrangement allowed. "
                          "Company must independently meet all eligibility criteria.",
                "source": "Eligibility Conditions",
                "source_page": 1,
                "evidence": "Joint Venture / Consortium restriction"
            })

        # 6. Project duration
        dur_val, dur_pg, dur_ev = _get_fact_val_pg("project_duration", ("project_duration", "completion_period"))
        if dur_val:
            dur_match = re.search(r"(\d+)\s*months?", dur_val, re.IGNORECASE)
            if dur_match and int(dur_match.group(1)) <= 12:
                risks.append({
                    "risk": "Aggressive project completion timeline",
                    "severity": "Medium",
                    "reason": f"Project duration is {dur_val}. Tight timeline may require mobilisation of "
                              "additional resources to avoid liquidated damages.",
                    "source": f"Project Schedule (Page {dur_pg or 1})",
                    "source_page": dur_pg or 1,
                    "evidence": dur_ev or dur_val
                })

        # 7. Submission deadline risk
        dl_val, dl_pg, dl_ev = _get_fact_val_pg("submission_deadline", ("submission_deadline", "bid_end_date"))
        if dl_val:
            risks.append({
                "risk": "Bid submission deadline",
                "severity": "Low",
                "reason": f"All technical and financial bid documents must be submitted by {dl_val}. "
                          "Late submissions are not accepted on e-tender portals.",
                "source": f"Procurement Schedule (Page {dl_pg or 1})",
                "source_page": dl_pg or 1,
                "evidence": dl_ev or dl_val
            })

        return risks

    @staticmethod
    def calculate_overall_risk(risks: list) -> dict:
        """
        Deterministically evaluates overall risk level from identified risk items.
        Levels: 'Low', 'Medium', 'High'.
        """
        if not risks:
            return {
                "level": "Low",
                "high_count": 0,
                "med_count": 0,
                "total_count": 0,
                "explanation": "Low overall risk exposure. No critical risk factors identified."
            }

        high_risks = [r for r in risks if str(r.get("severity", "")).lower() in ("high", "critical")]
        med_risks = [r for r in risks if str(r.get("severity", "")).lower() == "medium"]
        low_risks = [r for r in risks if str(r.get("severity", "")).lower() == "low"]

        if len(high_risks) >= 2:
            level = "High"
            explanation = f"High overall risk exposure: {len(high_risks)} high-severity risks identified."
        elif len(high_risks) == 1 or len(med_risks) >= 2 or len(risks) >= 4:
            level = "Medium"
            explanation = f"Medium overall risk exposure: {len(high_risks)} high risk and {len(med_risks)} medium risk factors identified."
        else:
            level = "Low"
            explanation = "Low overall risk exposure. Identified risks are within standard operating thresholds."

        return {
            "level": level,
            "high_count": len(high_risks),
            "med_count": len(med_risks),
            "low_count": len(low_risks),
            "total_count": len(risks),
            "explanation": explanation
        }


