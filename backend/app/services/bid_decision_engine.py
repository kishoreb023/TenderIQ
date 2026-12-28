class BidDecisionEngine:
    """
    Deterministic rule-based decision support engine for TenderIQ.
    Evaluates company qualification, suitability score, risk level, and missing information
    to produce a reliable, explainable bid recommendation.
    """

    @staticmethod
    def evaluate_bid_decision(
        company_match: dict,
        suitability_score: dict,
        risks: list[dict],
        missing_info: list[str],
        tender_info: dict | None = None
    ) -> dict:
        overall_status = company_match.get("overall_status", "INSUFFICIENT COMPANY INFORMATION")
        overall_score = suitability_score.get("overall_score", 0)
        
        high_risks = [r for r in risks if str(r.get("severity", "")).lower() in ("high", "critical")]
        med_risks = [r for r in risks if str(r.get("severity", "")).lower() == "medium"]
        
        key_factors = []

        # 1. No company profile
        if overall_status == "INSUFFICIENT COMPANY INFORMATION":
            return {
                "recommendation": "INSUFFICIENT INFORMATION",
                "reason": (
                    "Company profile details (turnover or experience) are missing. "
                    "Update company profile for an accurate bid suitability assessment."
                ),
                "confidence": "Low",
                "key_factors": ["Missing company profile data"]
            }

        # 2. Hard eligibility mismatch
        if overall_status == "MISMATCH":
            reason = company_match.get("reason") or "Company does not meet minimum eligibility criteria."
            return {
                "recommendation": "NOT RECOMMENDED",
                "reason": f"Eligibility Mismatch: {reason}",
                "confidence": "High",
                "key_factors": [reason]
            }

        # 3. High risks or low overall score (< 45)
        if len(high_risks) >= 2 or overall_score < 45:
            factors = []
            if len(high_risks) >= 2:
                factors.append(f"{len(high_risks)} high-severity risks identified")
            if overall_score < 45:
                factors.append(f"Low overall suitability score ({overall_score}/100)")
            if len(missing_info) >= 5:
                factors.append(f"{len(missing_info)} critical tender parameters unclarified")

            return {
                "recommendation": "REVIEW CAREFULLY",
                "reason": (
                    f"Significant project barriers detected ({', '.join(factors)}). "
                    "Executive review and risk mitigation are required before deciding to bid."
                ),
                "confidence": "High",
                "key_factors": factors
            }

        # 4. Strong qualification (Score >= 75, match, <= 1 high risk)
        if overall_score >= 75 and overall_status in ("MATCH", "PARTIAL MATCH") and len(high_risks) <= 1:
            if overall_status == "MATCH" and len(high_risks) == 0:
                rec = "RECOMMENDED TO BID"
                reason = (
                    f"Strong alignment across all eligibility and technical criteria (Suitability Score: {overall_score}/100). "
                    "Low risk exposure. Proceed with bid preparation."
                )
                conf = "High"
            else:
                rec = "RECOMMENDED TO BID"
                reason = (
                    f"Company meets core eligibility thresholds with high suitability ({overall_score}/100). "
                    "Address minor risk factors during financial proposal preparation."
                )
                conf = "High"

            key_factors.append(f"Suitability Score: {overall_score}/100")
            key_factors.append(f"Company Match: {overall_status}")
            if len(risks) > 0:
                key_factors.append(f"{len(risks)} total risk factors identified")

            return {
                "recommendation": rec,
                "reason": reason,
                "confidence": conf,
                "key_factors": key_factors
            }

        # 5. Moderate score (50-74) or moderate risks
        factors = [
            f"Suitability score: {overall_score}/100",
            f"Qualification status: {overall_status}"
        ]
        if len(med_risks) > 0:
            factors.append(f"{len(med_risks)} medium severity risks")
        if len(missing_info) > 0:
            factors.append(f"{len(missing_info)} missing document parameters")

        return {
            "recommendation": "BID WITH CAUTION",
            "reason": (
                f"Company partially/fully qualifies with a suitability score of {overall_score}/100. "
                "Careful review of commercial terms, deadlines, and penalty clauses is recommended."
            ),
            "confidence": "Medium",
            "key_factors": factors
        }
