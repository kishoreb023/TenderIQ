"""
Document Structure Analyzer & Noise Filter for TenderIQ.

Provides:
1. TOC (Table of Contents) detection to filter out navigation noise.
2. Repetitive running header and footer detection.
3. Digital signature certificate noise filtering.
4. Dynamic section classification across tender documents.
"""

import re
import logging
from typing import List, Dict, Any, Set

logger = logging.getLogger(__name__)


def is_toc_page(text: str, page_num: int = 1) -> bool:
    """
    Detects whether a page is a Table of Contents / Index page.
    Guards against misclassifying key schedule or NIT summary pages.
    """
    if not text:
        return False

    t_lower = text.lower()
    first_400 = t_lower[:400]

    # Explicit TOC header check first: if page starts with "table of contents", it is TOC
    if "table of contents" in first_400 or "summary of contents" in first_400:
        return True

    # Guard: Never classify pages containing master schedule / important dates headers as TOC
    never_toc_keywords = [
        "important dates", "schedule of events", "master index", "dates — master index"
    ]
    if any(kw in first_400 for kw in never_toc_keywords):
        return False

    # Refined explicit TOC keywords
    explicit_toc_keywords = [
        "contents of document", "index of document",
        "index of sections", "list of volume", "document index"
    ]
    for kw in explicit_toc_keywords:
        if kw in first_400:
            return True

    # Dot leaders (e.g. "1.1 Scope ......... 14")
    dot_leaders = re.findall(r"\.\s*\.\s*\.\s*\.\s*\.", text)
    if len(dot_leaders) >= 3:
        return True

    # Navigation-style sequence patterns (e.g. "I 5 Instructions to Bidders I 6 Eligibility Criteria I 7")
    toc_seq_pattern = re.findall(r"\b[IVXLCDM\d]+\s+\d+\s+[A-Z][a-zA-Z\s]{4,30}\s+[IVXLCDM\d]+\s+\d+\b", text)
    if len(toc_seq_pattern) >= 2:
        return True

    # Page number reference patterns at line ends (e.g. "Section 4 Scope of Work ..... Page 42")
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    toc_line_matches = 0
    for line in lines:
        if re.search(r"(\.{3,}|\-{3,}|\s{4,})\s*\d+$", line) or re.search(r"\bpage\s+\d+$", line, re.IGNORECASE):
            toc_line_matches += 1

    if len(lines) > 5 and (toc_line_matches / len(lines)) > 0.35:
        return True

    return False


def is_digital_signature_noise(text: str) -> bool:
    """
    Returns True if the line/text block is digital signature metadata rather than project information.
    """
    if not text:
        return False
    t_lower = text.lower()

    signature_keywords = [
        "digitally signed", "signature valid", "eprocure-eproc",
        "eprocure", "digital signature", "signed by",
        "reason: tender", "location: eprocure", "location: server",
        "certificate validity", "cn=", "ou=", "o=government"
    ]

    for kw in signature_keywords:
        if kw in t_lower:
            return True

    return False


def extract_running_headers_footers(pages: List[Dict[str, Any]]) -> Set[str]:
    """
    Identifies repetitive header and footer strings appearing across multiple pages.
    """
    if len(pages) < 3:
        return set()

    line_counts: Dict[str, int] = {}
    total_pages = len(pages)

    for page in pages:
        p_text = page.get("text", "")
        if not p_text:
            continue
        lines = [l.strip() for l in p_text.split("\n") if len(l.strip()) > 8]
        # Check first 2 and last 2 lines
        candidates = lines[:2] + lines[-2:]
        seen_in_page = set()
        for cand in candidates:
            if cand not in seen_in_page:
                seen_in_page.add(cand)
                line_counts[cand] = line_counts.get(cand, 0) + 1

    # Lines appearing in >= 30% of pages are running headers/footers
    repetitive_noise = {line for line, count in line_counts.items() if (count / total_pages) >= 0.30}
    return repetitive_noise


def clean_page_text_for_semantic_analysis(page_text: str, repetitive_headers: Set[str] = None) -> str:
    """
    Cleans page text by removing TOC indicators, digital signature lines, and repetitive headers.
    """
    if not page_text:
        return ""

    lines = page_text.split("\n")
    clean_lines = []

    for line in lines:
        line_str = line.strip()
        if not line_str:
            continue

        # Skip repetitive headers/footers
        if repetitive_headers and line_str in repetitive_headers:
            continue

        # Skip digital signature noise lines
        if is_digital_signature_noise(line_str):
            continue

        clean_lines.append(line_str)

    return "\n".join(clean_lines)


def classify_document_sections(pages: List[Dict[str, Any]]) -> Dict[str, List[int]]:
    """
    Dynamically maps page numbers to document section types.
    """
    sections: Dict[str, List[int]] = {
        "nit_summary": [],
        "scope_of_work": [],
        "eligibility_qualification": [],
        "financial_requirements": [],
        "dates_timeline": [],
        "boq_pricing": [],
        "required_documents": [],
        "corrigenda": []
    }

    for p in pages:
        p_num = p.get("page", p.get("page_number", 1))
        p_text = p.get("text", "")
        if not p_text or is_toc_page(p_text, p_num):
            continue

        t_lower = p_text.lower()

        if any(k in t_lower for k in ["notice inviting tender", "nit no", "tender summary", "brief description", "name of work"]):
            sections["nit_summary"].append(p_num)

        if any(k in t_lower for k in ["scope of work", "description of work", "work requirements", "terms of reference"]):
            sections["scope_of_work"].append(p_num)

        if any(k in t_lower for k in ["eligibility criteria", "qualification criteria", "minimum turnover", "technical capacity", "similar work"]):
            sections["eligibility_qualification"].append(p_num)

        if any(k in t_lower for k in ["estimated cost", "emd", "bid security", "tender fee", "performance security", "turnover"]):
            sections["financial_requirements"].append(p_num)

        if any(k in t_lower for k in ["submission deadline", "pre-bid meeting", "bid opening", "schedule of events", "important dates"]):
            sections["dates_timeline"].append(p_num)

        if any(k in t_lower for k in ["bill of quantities", "boq", "price schedule", "financial proposal"]):
            sections["boq_pricing"].append(p_num)

        if any(k in t_lower for k in ["list of documents", "documents to be submitted", "checklist", "annexure"]):
            sections["required_documents"].append(p_num)

        if any(k in t_lower for k in ["corrigendum", "addendum", "amendment", "clarification"]):
            sections["corrigenda"].append(p_num)

    return sections
