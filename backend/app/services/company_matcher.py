import re
from app.models.company import Company


def parse_inr_crore(val: str | int | float | None) -> float | None:
    """
    Parses a display string like '₹60 Crore', '₹60 Cr', '₹50 Lakh',
    or a plain float/int, and returns the value in Crore.
    Returns None if it cannot be parsed.
    """
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)

    s = str(val).strip()
    s = re.sub(r"[₹$]|Rs\.?|INR", "", s, flags=re.IGNORECASE).strip()

    m = re.match(r"([\d\.,]+)\s*(crore|cr|lakh|lakhs|million)?", s, re.IGNORECASE)
    if not m:
        return None

    try:
        num = float(m.group(1).replace(",", ""))
    except ValueError:
        return None

    unit = (m.group(2) or "crore").lower()
    if "lakh" in unit:
        return round(num / 100.0, 4)  # Convert lakh -> crore
    elif "million" in unit:
        return round(num / 10.0, 4)   # 1 million ≈ 0.1 crore
    else:
        return num  # Already in crore


def parse_years(val: str | int | float | None) -> float | None:
    """Parses strings like '7 years', '12 yrs', '5 Years' -> 7.0"""
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    m = re.search(r"([\d\.]+)", str(val))
    if m:
        try:
            return float(m.group(1))
        except ValueError:
            return None
    return None


class CompanyMatcher:

    @staticmethod
    def match_company_to_tender(
        company: Company | None,
        tender_info: dict,
        extracted_analysis: dict | None = None
    ) -> dict:
        """
        Deterministically evaluates company capabilities against tender requirements.

        Statuses per category:
        - MATCH
        - PARTIAL MATCH
        - MISMATCH
        - NOT IDENTIFIED
        - INSUFFICIENT COMPANY INFORMATION
        """
        if company is None:
            return {
                "overall_status": "INSUFFICIENT COMPANY INFORMATION",
                "reason": "No company profile associated with this tender evaluation.",
                "categories": {
                    "turnover": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                    "experience": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                    "technical": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                    "certifications": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                    "licenses": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                    "location": {
                        "status": "INSUFFICIENT COMPANY INFORMATION",
                        "reason": "No company linked to this tender."
                    },
                }
            }

        categories = {}
        eligibility = (extracted_analysis or {}).get("eligibility", {}) if extracted_analysis else {}

        # ── 1. Turnover Match ────────────────────────────────────────────────
        min_turnover_raw = (
            tender_info.get("minimum_turnover")
            or eligibility.get("minimum_turnover")
            or eligibility.get("average_turnover")
        )
        req_turnover_cr = parse_inr_crore(min_turnover_raw)
        comp_turnover_cr = company.annual_turnover  # stored as float Crore in DB

        if comp_turnover_cr is None:
            categories["turnover"] = {
                "status": "INSUFFICIENT COMPANY INFORMATION",
                "reason": "Company annual turnover is missing in the company profile. Please update the profile."
            }
        elif req_turnover_cr is None or not min_turnover_raw or str(min_turnover_raw).lower() in ("not identified", "none", ""):
            categories["turnover"] = {
                "status": "NOT IDENTIFIED",
                "reason": "Tender minimum turnover requirement could not be identified from the document."
            }
        elif comp_turnover_cr >= req_turnover_cr:
            categories["turnover"] = {
                "status": "MATCH",
                "reason": (
                    f"Company annual turnover (₹{comp_turnover_cr:g} Cr) meets/exceeds "
                    f"tender minimum requirement ({min_turnover_raw})."
                )
            }
        else:
            categories["turnover"] = {
                "status": "MISMATCH",
                "reason": (
                    f"Company annual turnover (₹{comp_turnover_cr:g} Cr) is below "
                    f"tender minimum requirement ({min_turnover_raw})."
                )
            }

        # ── 2. Experience Match ──────────────────────────────────────────────
        min_exp_raw = (
            tender_info.get("minimum_experience")
            or eligibility.get("experience")
            or eligibility.get("minimum_experience")
        )
        req_exp_years = parse_years(min_exp_raw)
        comp_exp_years = company.experience_years  # stored as int in DB

        if comp_exp_years is None:
            categories["experience"] = {
                "status": "INSUFFICIENT COMPANY INFORMATION",
                "reason": "Company experience years not provided in the company profile. Please update the profile."
            }
        elif req_exp_years is None or not min_exp_raw or str(min_exp_raw).lower() in ("not identified", "none", ""):
            categories["experience"] = {
                "status": "NOT IDENTIFIED",
                "reason": "Tender experience requirement could not be identified from the document."
            }
        elif comp_exp_years >= req_exp_years:
            categories["experience"] = {
                "status": "MATCH",
                "reason": (
                    f"Company experience ({comp_exp_years} years) meets/exceeds "
                    f"tender requirement ({min_exp_raw})."
                )
            }
        else:
            categories["experience"] = {
                "status": "MISMATCH",
                "reason": (
                    f"Company experience ({comp_exp_years} years) is below "
                    f"tender requirement ({min_exp_raw})."
                )
            }

        # ── 3. Technical Capabilities & Generic Domain Taxonomy Alignment ───
        comp_caps = company.technical_capabilities or []
        scope_items = (extracted_analysis or {}).get("technical_requirements", {}).get("scope_of_work", []) if extracted_analysis else []
        tender_title = (tender_info.get("title") or "").strip()
        scope_text = (" ".join(scope_items) + " " + tender_title).strip()

        # Pre-validate tender scope / title to prevent corrupted strings (like "ment.") from causing false mismatches
        def is_corrupted_scope(t_str: str, s_str: str) -> bool:
            combined = (t_str + " " + s_str).strip().lower()
            if not combined or len(combined) < 10:
                return True
            if t_str.lower() in ("ment.", "none", "not identified", "n/a", "null", ""):
                return True
            if re.search(r"^[a-z]{1,8}\.$", t_str.lower()):
                return True
            return False

        if not comp_caps:
            categories["technical"] = {
                "status": "INSUFFICIENT COMPANY INFORMATION",
                "reason": "Company technical capabilities not listed in profile. Please update the profile."
            }
        elif is_corrupted_scope(tender_title, " ".join(scope_items)):
            categories["technical"] = {
                "status": "NOT IDENTIFIED",
                "reason": "Tender project scope could not be reliably extracted from the document. Technical capability matching requires manual verification."
            }
        else:
            caps_str = ", ".join(comp_caps[:5])
            scope_lower = scope_text.lower()
            
            DOMAIN_CLUSTERS = {
                "Roads & Highways": ["road", "highway", "expressway", "epc road", "paving", "asphalt", "bypass", "carriageway", "laning", "nhai", "pwd road"],
                "Bridges & Tunnels": ["bridge", "flyover", "viaduct", "tunnel", "subway", "overbridge", "underpass", "aqueduct"],
                "Buildings & Infrastructure": ["building", "housing", "residential", "commercial", "institutional", "school", "college", "campus", "civil work", "structure"],
                "Healthcare & Medical": ["hospital", "healthcare", "medical", "clinic", "pharmaceutical", "lab equipment", "diagnostic"],
                "Water & Sanitation": ["water", "pipeline", "sewage", "dam", "canal", "irrigation", "stp", "wtp", "drainage", "plumbing", "sanitation"],
                "Railways & Metro": ["railway", "track", "metro", "signaling", "station", "locomotive"],
                "Power & Renewable Energy": ["power", "solar", "renewable", "transmission", "substation", "electrical", "grid", "thermal", "wind", "pv plant"],
                "IT & Software Systems": ["software", "it system", "database", "cloud", "network", "cybersecurity", "hardware", "erp", "portal", "digital", "system integration"],
                "Telecom & Networking": ["telecom", "fiber", "optical", "5g", "tower", "broadband"],
                "Logistics & Transport": ["transport", "fleet", "logistics", "supply chain", "warehousing", "freight"],
                "Mining & Minerals": ["mining", "minerals", "coal", "excavation", "quarry"],
                "Manufacturing & Supply": ["manufacturing", "supply", "equipment supply", "procurement", "machinery", "fabrication", "assembly", "distribution"],
                "Consultancy & Advisory": ["consultancy", "advisory", "dpr", "feasibility", "project management consultancy", "pmc", "audit", "supervision", "architectural"],
                "Security & Facility Management": ["security", "facility management", "manpower", "housekeeping", "surveillance", "guarding"],
                "Civil Construction & EPC": ["civil construction", "epc", "turnkey", "o&m", "operation and maintenance"],
            }

            tender_domains = set()
            for d_name, d_kws in DOMAIN_CLUSTERS.items():
                if any(kw in scope_lower for kw in d_kws):
                    tender_domains.add(d_name)

            comp_caps_text = " ".join(comp_caps).lower()
            comp_domains = set()
            for d_name, d_kws in DOMAIN_CLUSTERS.items():
                if any(kw in comp_caps_text for kw in d_kws):
                    comp_domains.add(d_name)

            if tender_domains and comp_domains and not (tender_domains & comp_domains):
                t_dom_str = ", ".join(sorted(tender_domains))
                c_dom_str = ", ".join(sorted(comp_domains))
                categories["technical"] = {
                    "status": "MISMATCH",
                    "reason": f"Domain Mismatch: Tender project falls under [{t_dom_str}], but company declared capabilities ({caps_str}) are in [{c_dom_str}]."
                }
            else:
                generic_stop_words = {
                    "construction", "works", "work", "service", "services", "project", "projects",
                    "management", "supply", "installation", "system", "systems", "development",
                    "solution", "solutions", "engineering", "contractor", "contracting", "department"
                }
                if scope_lower.strip():
                    matched_count = 0
                    for cap in comp_caps:
                        cap_words = [w for w in cap.lower().split() if len(w) > 3 and w not in generic_stop_words]
                        if cap_words and any(w in scope_lower for w in cap_words):
                            matched_count += 1
                    
                    if matched_count > 0:
                        categories["technical"] = {
                            "status": "MATCH" if (matched_count >= max(1, len(comp_caps) // 2) or (tender_domains and tender_domains & comp_domains)) else "PARTIAL MATCH",
                            "reason": f"Company technical capabilities align with tender scope domain. Declared capabilities: {caps_str}."
                        }
                    elif tender_domains and tender_domains & comp_domains:
                        categories["technical"] = {
                            "status": "MATCH",
                            "reason": f"Domain Match: Company capabilities align with tender domain [{', '.join(tender_domains & comp_domains)}]."
                        }
                    else:
                        categories["technical"] = {
                            "status": "MISMATCH",
                            "reason": f"Company declared capabilities ({caps_str}) do not match tender project scope domain ({tender_title[:100] if tender_title else 'Tender Scope'})."
                        }
                else:
                    categories["technical"] = {
                        "status": "MATCH",
                        "reason": f"Company has declared technical capabilities: {caps_str}."
                    }

        # ── 4. Certifications ────────────────────────────────────────────────
        comp_certs = company.certifications or []
        if comp_certs:
            cert_str = ", ".join(comp_certs[:4])
            categories["certifications"] = {
                "status": "MATCH",
                "reason": f"Company holds certifications: {cert_str}."
            }
        else:
            categories["certifications"] = {
                "status": "NOT IDENTIFIED",
                "reason": "No quality certifications (e.g. ISO 9001) listed in company profile."
            }

        # ── 5. Licenses ──────────────────────────────────────────────────────
        comp_lic = company.licenses or []
        if comp_lic:
            lic_str = ", ".join(comp_lic[:4])
            categories["licenses"] = {
                "status": "MATCH",
                "reason": f"Company holds licenses/registrations: {lic_str}."
            }
        else:
            categories["licenses"] = {
                "status": "NOT IDENTIFIED",
                "reason": "No statutory licenses or contractor registrations listed in company profile."
            }

        # ── 6. Location Match ────────────────────────────────────────────────
        raw_loc = tender_info.get("project_location") or tender_info.get("state") or ""
        tender_loc_clean = raw_loc if not any(bad in str(raw_loc).lower() for bad in ("tender no", "hospital tender", "nit no", "ref no")) else ""
        comp_state = (company.state or "").strip()
        comp_city = (company.city or "").strip()
        comp_loc_str = f"{comp_city}, {comp_state}".strip(", ")

        if not comp_state and not comp_city:
            categories["location"] = {
                "status": "NOT IDENTIFIED",
                "reason": "Company state/city not specified in profile. Assuming national operations."
            }
        elif not tender_loc_clean:
            categories["location"] = {
                "status": "NOT IDENTIFIED",
                "reason": "Tender project location / state could not be identified from the document."
            }
        else:
            t_loc_lower = tender_loc_clean.lower()
            c_city_lower = comp_city.lower() if comp_city else ""
            c_state_lower = comp_state.lower() if comp_state else ""

            city_match = c_city_lower and c_city_lower in t_loc_lower
            state_match = c_state_lower and c_state_lower in t_loc_lower

            if city_match and state_match:
                categories["location"] = {
                    "status": "MATCH",
                    "reason": f"Exact city and state match ({comp_loc_str} -> {tender_loc_clean})."
                }
            elif state_match:
                categories["location"] = {
                    "status": "PARTIAL MATCH",
                    "reason": f"State match ({comp_state}). Tender project is in {tender_loc_clean} while company is based in {comp_loc_str}."
                }
            elif city_match:
                categories["location"] = {
                    "status": "MATCH",
                    "reason": f"City match ({comp_city})."
                }
            else:
                categories["location"] = {
                    "status": "PARTIAL MATCH",
                    "reason": f"Company registered in {comp_loc_str}. Tender project located in {tender_loc_clean}. Local site mobilization required."
                }

        # ── Overall Status ───────────────────────────────────────────────────
        core_statuses = [
            categories["turnover"]["status"],
            categories["experience"]["status"],
            categories["technical"]["status"],
        ]

        mismatched_cats = [c for c in ["technical", "turnover", "experience"] if categories[c]["status"] == "MISMATCH"]

        if mismatched_cats:
            overall_status = "MISMATCH"
            reasons = [categories[c]["reason"] for c in mismatched_cats]
            overall_reason = f"Core eligibility mismatch: {' | '.join(reasons)}"
        elif all(s == "INSUFFICIENT COMPANY INFORMATION" for s in core_statuses):
            overall_status = "INSUFFICIENT COMPANY INFORMATION"
            overall_reason = "Company profile is missing key information. Update company profile for accurate matching."
        elif any(s == "INSUFFICIENT COMPANY INFORMATION" for s in [categories["turnover"]["status"], categories["experience"]["status"]]):
            overall_status = "INSUFFICIENT COMPANY INFORMATION"
            overall_reason = "Financial or experience profile incomplete. Please update company profile."
        elif all(s == "MATCH" for s in core_statuses):
            overall_status = "MATCH"
            overall_reason = "Company meets all core eligibility criteria: turnover, experience, and technical capability."
        elif any(s == "PARTIAL MATCH" for s in core_statuses):
            overall_status = "PARTIAL MATCH"
            overall_reason = "Company partially meets requirements. Some criteria need verification."
        elif any(s == "NOT IDENTIFIED" for s in core_statuses):
            matched = sum(1 for s in core_statuses if s == "MATCH")
            if matched >= 2:
                overall_status = "PARTIAL MATCH"
                overall_reason = "Company meets identified criteria. Some tender requirements could not be extracted from document."
            else:
                overall_status = "NOT IDENTIFIED"
                overall_reason = "Tender requirements could not be fully identified. Manual verification recommended."
        else:
            overall_status = "PARTIAL MATCH"
            overall_reason = "Mixed eligibility results. Verify against original tender document."

        return {
            "overall_status": overall_status,
            "reason": overall_reason,
            "categories": categories
        }
