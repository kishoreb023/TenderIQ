from app.services.risk_engine import RiskEngine


class SuitabilityScorer:

    @staticmethod
    def calculate_suitability_score(company_match: dict, risks: list, missing_info: list, tender_info: dict | None = None) -> dict:
        """
        Calculates a transparent, deterministic suitability score (0 - 100).

        Weighting:
        - Eligibility Match: 25 pts
        - Technical Capability: 20 pts
        - Financial Capacity: 20 pts
        - Experience Match: 15 pts
        - Timeline Feasibility: 10 pts
        - Risk Level: 10 pts
        Total: 100 pts
        """
        categories = company_match.get("categories", {})
        turnover_cat = categories.get("turnover", {})
        exp_cat = categories.get("experience", {})
        tech_cat = categories.get("technical", {})
        cert_cat = categories.get("certifications", {})

        turnover_status = turnover_cat.get("status", "NOT IDENTIFIED")
        exp_status = exp_cat.get("status", "NOT IDENTIFIED")
        tech_status = tech_cat.get("status", "NOT IDENTIFIED")
        cert_status = cert_cat.get("status", "NOT IDENTIFIED")

        # ── 1. Eligibility Match (25 pts) ────────────────────────────────────
        # Based on turnover + experience baseline qualification
        if turnover_status == "MATCH" and exp_status == "MATCH":
            eligibility_score = 25
            eligibility_exp = (
                f"{turnover_cat.get('reason', 'Turnover meets requirement.')} "
                f"{exp_cat.get('reason', 'Experience meets requirement.')}"
            ).strip()
        elif turnover_status == "MATCH" and exp_status in ("NOT IDENTIFIED", "PARTIAL MATCH"):
            eligibility_score = 20
            eligibility_exp = (
                f"Turnover matches: {turnover_cat.get('reason', '')} "
                "Experience requirement not fully identified or partial match."
            ).strip()
        elif exp_status == "MATCH" and turnover_status in ("NOT IDENTIFIED", "PARTIAL MATCH"):
            eligibility_score = 20
            eligibility_exp = (
                f"Experience matches: {exp_cat.get('reason', '')} "
                "Turnover requirement not fully identified or partial match."
            ).strip()
        elif turnover_status == "MATCH" or exp_status == "MATCH":
            eligibility_score = 18
            eligibility_exp = "One of the core eligibility criteria (turnover or experience) is confirmed to match."
        elif turnover_status in ("INSUFFICIENT COMPANY INFORMATION", "MISMATCH") or exp_status in ("INSUFFICIENT COMPANY INFORMATION", "MISMATCH"):
            if turnover_status == "MISMATCH" or exp_status == "MISMATCH":
                eligibility_score = 5
                eligibility_exp = "Company does not meet one or more minimum eligibility thresholds stated in the tender."
            else:
                eligibility_score = 10
                eligibility_exp = "Insufficient company profile data to evaluate eligibility precisely. Update company profile."
        elif turnover_status == "NOT IDENTIFIED" and exp_status == "NOT IDENTIFIED":
            eligibility_score = 12
            eligibility_exp = "Tender eligibility requirements could not be identified from the document. Manual review needed."
        else:
            eligibility_score = 12
            eligibility_exp = "Eligibility verification requires further review against the original tender document."

        # ── 2. Technical Capability (20 pts) ─────────────────────────────────
        if tech_status == "MATCH" and cert_status == "MATCH":
            technical_score = 20
            technical_exp = (
                f"{tech_cat.get('reason', 'Technical capabilities match.')} "
                f"{cert_cat.get('reason', 'Quality certifications confirmed.')}"
            ).strip()
        elif tech_status == "MATCH":
            technical_score = 17
            technical_exp = tech_cat.get("reason", "Company technical capabilities match the project scope.")
        elif tech_status == "PARTIAL MATCH":
            technical_score = 13
            technical_exp = tech_cat.get("reason", "Company capabilities partially match the project requirements.")
        elif tech_status == "MISMATCH":
            technical_score = 2
            technical_exp = tech_cat.get("reason", "Company declared capabilities do not match tender project scope domain.")
        elif tech_status == "INSUFFICIENT COMPANY INFORMATION":
            technical_score = 8
            technical_exp = "Company technical capabilities not listed in profile. Update the company profile."
        else:
            technical_score = 8
            technical_exp = "Technical capability assessment requires detailed review."

        # ── 3. Financial Capacity (20 pts) ────────────────────────────────────
        # Evaluates financial strength and turnover buffer relative to contract
        if turnover_status == "MATCH":
            financial_score = 20
            financial_exp = turnover_cat.get(
                "reason",
                "Company annual turnover meets or exceeds the tender's estimated contract value."
            )
        elif turnover_status == "PARTIAL MATCH":
            financial_score = 13
            financial_exp = "Company turnover is near but may not fully meet tender financial requirements."
        elif turnover_status == "NOT IDENTIFIED":
            financial_score = 12
            financial_exp = "Tender financial eligibility threshold not identified. Financial capability assumed adequate pending verification."
        elif turnover_status == "MISMATCH":
            financial_score = 4
            financial_exp = turnover_cat.get("reason", "Company turnover is below tender financial requirement.")
        else:
            financial_score = 8
            financial_exp = "Company financial profile incomplete. Update annual turnover in company profile."

        # ── 4. Experience Match (15 pts) ──────────────────────────────────────
        if exp_status == "MATCH":
            experience_score = 15
            experience_exp = exp_cat.get("reason", "Company experience meets tender requirement.")
        elif exp_status == "PARTIAL MATCH":
            experience_score = 10
            experience_exp = "Company experience partially meets stated requirement."
        elif exp_status == "NOT IDENTIFIED":
            experience_score = 10
            experience_exp = "Tender experience requirement not identified. Experience assumed adequate pending verification."
        elif exp_status == "MISMATCH":
            experience_score = 3
            experience_exp = exp_cat.get("reason", "Company experience is below tender requirement.")
        else:
            experience_score = 7
            experience_exp = "Company experience years not provided in profile."

        # ── 5. Timeline Feasibility (10 pts) ─────────────────────────────────
        sub_deadline = None
        if tender_info:
            sub_deadline = tender_info.get("submission_deadline") or (tender_info.get("important_dates") or {}).get("submission_deadline")

        date_missing = any("Submission Deadline" in item or "Opening Date" in item for item in missing_info)

        if sub_deadline and str(sub_deadline).lower() not in ("none", "not identified", "n/a", ""):
            if not date_missing:
                timeline_score = 10
                timeline_exp = f"Submission deadline clearly identified ({sub_deadline}). Schedule is feasible."
            else:
                timeline_score = 7
                timeline_exp = f"Submission deadline identified ({sub_deadline}), but some timeline parameters require clarification."
        elif date_missing:
            timeline_score = 3
            timeline_exp = "Bid Submission Deadline not identified in document. Schedule feasibility is unverified."
        elif len(missing_info) <= 3:
            timeline_score = 7
            timeline_exp = f"{len(missing_info)} parameters unclarified. Submission timeline requires review."
        else:
            timeline_score = 3
            timeline_exp = f"{len(missing_info)} critical parameters missing. Timeline planning may be impacted."

        # ── 6. Risk Level (10 pts) ────────────────────────────────────────────
        # UNIFIED with RiskEngine.calculate_overall_risk to prevent contradictions
        risk_summary = RiskEngine.calculate_overall_risk(risks)
        risk_level = risk_summary.get("level", "Low")

        if risk_level == "Low":
            risk_score = 10
            risk_exp = f"Low overall risk exposure. {risk_summary.get('explanation')}"
        elif risk_level == "Medium":
            risk_score = 6
            risk_exp = f"Medium overall risk exposure. {risk_summary.get('explanation')}"
        else:
            risk_score = 2
            risk_exp = f"High overall risk exposure. {risk_summary.get('explanation')}"

        overall_score = round(
            eligibility_score + technical_score + financial_score +
            experience_score + timeline_score + risk_score, 1
        )

        score_breakdown = [
            {
                "category": "Eligibility Match",
                "score": eligibility_score,
                "max_score": 25,
                "weight": "25%",
                "explanation": eligibility_exp
            },
            {
                "category": "Technical Capability",
                "score": technical_score,
                "max_score": 20,
                "weight": "20%",
                "explanation": technical_exp
            },
            {
                "category": "Financial Capacity",
                "score": financial_score,
                "max_score": 20,
                "weight": "20%",
                "explanation": financial_exp
            },
            {
                "category": "Experience Match",
                "score": experience_score,
                "max_score": 15,
                "weight": "15%",
                "explanation": experience_exp
            },
            {
                "category": "Timeline Feasibility",
                "score": timeline_score,
                "max_score": 10,
                "weight": "10%",
                "explanation": timeline_exp
            },
            {
                "category": "Risk Level",
                "score": risk_score,
                "max_score": 10,
                "weight": "10%",
                "explanation": risk_exp
            },
        ]

        component_sum = round(sum(item["score"] for item in score_breakdown), 1)
        if overall_score != component_sum:
            raise ValueError(f"Score calculation error: overall_score ({overall_score}) != sum of components ({component_sum})")


        return {
            "overall_score": overall_score,
            "eligibility_score": eligibility_score,
            "technical_score": technical_score,
            "financial_score": financial_score,
            "experience_score": experience_score,
            "timeline_score": timeline_score,
            "risk_score": risk_score,
            "score_breakdown": score_breakdown
        }

