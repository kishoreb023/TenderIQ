import logging
import os
import re
from PIL import Image
import io

logger = logging.getLogger(__name__)

# Try importing PyMuPDF
try:
    import pymupdf as fitz
    FITZ_AVAILABLE = True
except ImportError:
    try:
        import fitz
        FITZ_AVAILABLE = True
    except ImportError:
        FITZ_AVAILABLE = False

# Try importing pypdf
try:
    from pypdf import PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False

# Try importing OCR libraries
try:
    import pytesseract
    from pdf2image import convert_from_path
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False


def _ocr_page_image(img) -> str:
    """Helper to run pytesseract on a PIL Image."""
    if not OCR_AVAILABLE:
        return ""
    try:
        ocr_t = pytesseract.image_to_string(img) or ""
        return ocr_t.strip()
    except Exception as e:
        logger.warning(f"tesseract OCR failed for image: {e}")
        return ""


def extract_pdf_content(file_path: str) -> dict:
    """
    Extracts text page-by-page from PDF with page tracking, structured representation,
    and intelligent per-page OCR fallback when text density is low.

    Returns:
        {
            "full_text": str,
            "extracted_text": str,
            "page_count": int,
            "pages": list[dict], # [{"page": 1, "text": "...", "text_density": 120, "has_ocr": False}, ...]
            "extracted_pages": list[dict],
            "extraction_status": str # "text_extracted" | "ocr_used" | "insufficient_text" | "extraction_failed"
        }
    """
    if not os.path.exists(file_path):
        return {
            "full_text": "",
            "extracted_text": "",
            "page_count": 0,
            "pages": [],
            "extracted_pages": [],
            "extraction_status": "extraction_failed"
        }

    extracted_pages = []
    full_text_list = []
    page_count = 0
    ocr_was_used = False

    # Strategy 1: PyMuPDF (High fidelity, layout aware)
    if FITZ_AVAILABLE:
        try:
            doc = fitz.open(file_path)
            page_count = len(doc)
            
            for idx in range(page_count):
                page_num = idx + 1
                page = doc[idx]
                
                # Layout-aware block extraction & sorting (top-to-bottom y0, left-to-right x0)
                raw_blocks = page.get_text("blocks") or []
                # Filter out image blocks (block type == 1) and sort text blocks (block type == 0)
                text_blocks = []
                for b in raw_blocks:
                    if len(b) >= 5 and b[4] and str(b[4]).strip():
                        text_blocks.append({
                            "bbox": (round(b[0], 2), round(b[1], 2), round(b[2], 2), round(b[3], 2)),
                            "text": str(b[4]).strip(),
                            "type": b[5] if len(b) > 5 else 0
                        })
                # Sort blocks by vertical coordinate y0 (grouped by 10pt line bands), then horizontal x0
                text_blocks.sort(key=lambda b: (round(b["bbox"][1] / 10.0) * 10.0, b["bbox"][0]))
                
                # Form clean layout-sorted page text
                if text_blocks:
                    p_text_clean = "\n".join([b["text"] for b in text_blocks])
                else:
                    p_text_clean = (page.get_text("text", sort=True) or "").strip()
                    
                clean_alphanumeric = re.sub(r"[^\w]", "", p_text_clean)
                char_count = len(p_text_clean)
                has_ocr = False
                ocr_confidence = None

                # Per-page OCR fallback if text density is low (< 50 printable characters)
                if len(clean_alphanumeric) < 50 and OCR_AVAILABLE:
                    try:
                        pix = page.get_pixmap(dpi=150)
                        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                        ocr_text = _ocr_page_image(img)
                        if len(re.sub(r"[^\w]", "", ocr_text)) > len(clean_alphanumeric):
                            p_text_clean = ocr_text
                            clean_alphanumeric = re.sub(r"[^\w]", "", ocr_text)
                            char_count = len(ocr_text)
                            has_ocr = True
                            ocr_was_used = True
                    except Exception as pe_ocr:
                        logger.warning(f"PyMuPDF page {page_num} OCR fallback failed: {pe_ocr}")

                layout_quality = "good" if len(clean_alphanumeric) >= 100 else ("low_density" if len(clean_alphanumeric) >= 50 else "ocr_required")

                extracted_pages.append({
                    "page_number": page_num,
                    "page": page_num,
                    "text": p_text_clean,
                    "blocks": text_blocks,
                    "tables": [],
                    "character_count": char_count,
                    "text_density": round(len(clean_alphanumeric) / max(char_count, 1), 4),
                    "has_ocr": has_ocr,
                    "ocr_used": has_ocr,
                    "ocr_confidence": ocr_confidence,
                    "extraction_method": "ocr" if has_ocr else "pymupdf",
                    "layout_quality": layout_quality,
                    "needs_ocr": len(clean_alphanumeric) < 50 and not has_ocr
                })

                if p_text_clean:
                    tag = " (OCR)" if has_ocr else ""
                    full_text_list.append(f"--- PAGE {page_num}{tag} ---\n{p_text_clean}")

            doc.close()
        except Exception as fe:
            logger.warning(f"PyMuPDF extraction failed for {file_path}, falling back: {fe}")
            extracted_pages = []
            full_text_list = []

    # Strategy 2: pypdf fallback if PyMuPDF didn't yield pages
    if not extracted_pages and PYPDF_AVAILABLE:
        try:
            reader = PdfReader(file_path)
            page_count = len(reader.pages)

            for idx, page in enumerate(reader.pages, start=1):
                p_text = page.extract_text() or ""
                p_text_clean = p_text.strip()
                clean_alphanumeric = re.sub(r"[^\w]", "", p_text_clean)
                has_ocr = False

                extracted_pages.append({
                    "page": idx,
                    "text": p_text_clean,
                    "text_density": len(clean_alphanumeric),
                    "has_ocr": has_ocr,
                    "extraction_method": "pypdf"
                })

                if p_text_clean:
                    full_text_list.append(f"--- PAGE {idx} ---\n{p_text_clean}")
        except Exception as pe:
            logger.warning(f"pypdf extraction failed for {file_path}: {pe}")

    full_text = "\n\n".join(full_text_list).strip()
    total_clean_len = len(re.sub(r"[^\w]", "", full_text))

    # Strategy 3: Global OCR fallback if document-wide text is still empty/insufficient
    if total_clean_len < 50 and OCR_AVAILABLE:
        try:
            logger.info(f"Global OCR fallback for document {file_path}")
            images = convert_from_path(file_path)
            ocr_pages = []
            ocr_text_list = []

            for idx, img in enumerate(images, start=1):
                ocr_t = _ocr_page_image(img)
                ocr_pages.append({
                    "page": idx,
                    "text": ocr_t,
                    "text_density": len(re.sub(r"[^\w]", "", ocr_t)),
                    "has_ocr": True,
                    "extraction_method": "ocr"
                })
                if ocr_t:
                    ocr_text_list.append(f"--- PAGE {idx} (OCR) ---\n{ocr_t}")

            ocr_full_text = "\n\n".join(ocr_text_list).strip()
            if len(re.sub(r"[^\w]", "", ocr_full_text)) >= 30:
                return {
                    "full_text": ocr_full_text,
                    "extracted_text": ocr_full_text,
                    "page_count": len(images),
                    "pages": ocr_pages,
                    "extracted_pages": ocr_pages,
                    "extraction_status": "ocr_used"
                }
        except Exception as ocr_err:
            logger.warning(f"Global OCR fallback failed for {file_path}: {ocr_err}")

    # Determine status
    if total_clean_len >= 50:
        status = "ocr_used" if ocr_was_used else "text_extracted"
    else:
        status = "insufficient_text" if full_text else "extraction_failed"

    fallback_msg = (
        full_text if full_text else
        "[Notice: This PDF contains scanned images or non-standard text. Structured metadata has been extracted where possible.]"
    )

    logger.info(f"[PDF_EXTRACT] File={file_path}, pages={page_count}, status={status}, total_len={total_clean_len}")

    return {
        "full_text": fallback_msg,
        "extracted_text": fallback_msg,
        "page_count": page_count,
        "pages": extracted_pages,
        "extracted_pages": extracted_pages,
        "extraction_status": status
    }


def extract_text_from_pdf(file_path: str) -> str:
    """
    Backwards-compatible helper returning simple text string.
    """
    result = extract_pdf_content(file_path)
    return result["extracted_text"]