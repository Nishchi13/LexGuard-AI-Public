"""Reading text out of uploaded files, including scans and photos (OCR),
and comparing two versions of a document."""

import difflib
import io
import os
import shutil

import pymupdf
from docx import Document

from analyzer import split_into_segments

TEXT_EXTENSIONS = (".pdf", ".docx", ".txt")
IMAGE_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".bmp")
SUPPORTED_EXTENSIONS = TEXT_EXTENSIONS + IMAGE_EXTENSIONS

# Tesseract language packs used for scans: English plus the Indian languages
# the analyzer understands.
OCR_LANGUAGES = os.getenv("OCR_LANGUAGES", "eng+hin+kan+tam+tel+mar")
MAX_OCR_PAGES = int(os.getenv("MAX_OCR_PAGES", "15"))
OCR_DPI = int(os.getenv("OCR_DPI", "200"))

# A PDF page with less text than this is treated as a scan.
MIN_CHARS_PER_PAGE = 20


class ExtractionError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def ocr_available():
    try:
        import pytesseract  # noqa: F401
    except ImportError:
        return False
    return shutil.which("tesseract") is not None


def _ocr_image(image):
    import pytesseract

    return pytesseract.image_to_string(image, lang=OCR_LANGUAGES)


def extract_pdf_text(file_bytes: bytes):
    """Extract text from a PDF, reading scanned pages with OCR when possible."""
    with pymupdf.open(stream=file_bytes, filetype="pdf") as document:
        pages = [page.get_text() for page in document]
        scanned = [i for i, text in enumerate(pages) if len(text.strip()) < MIN_CHARS_PER_PAGE]

        if scanned and len(scanned) == len(pages) and not ocr_available():
            raise ExtractionError(
                "ocr_unavailable",
                "This looks like a scanned PDF, and text recognition is not installed on this server.",
            )

        if scanned and ocr_available():
            from PIL import Image

            for index in scanned[:MAX_OCR_PAGES]:
                pixmap = document[index].get_pixmap(dpi=OCR_DPI)
                image = Image.open(io.BytesIO(pixmap.tobytes("png")))
                pages[index] = _ocr_image(image)

    return "\n".join(pages)


def extract_image_text(file_bytes: bytes):
    if not ocr_available():
        raise ExtractionError(
            "ocr_unavailable",
            "Reading photos needs text recognition, which is not installed on this server.",
        )
    from PIL import Image

    image = Image.open(io.BytesIO(file_bytes))
    image.load()
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    return _ocr_image(image)


def extract_docx_text(file_bytes: bytes):
    """Extract text from a DOCX document, including text inside tables."""
    document = Document(io.BytesIO(file_bytes))
    lines = [p.text for p in document.paragraphs if p.text.strip()]

    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                lines.extend(p.text for p in cell.paragraphs if p.text.strip())

    return "\n".join(lines)


def extract_text(filename: str, file_bytes: bytes):
    name = filename.lower()
    if name.endswith(".pdf"):
        return extract_pdf_text(file_bytes)
    if name.endswith(".docx"):
        return extract_docx_text(file_bytes)
    if name.endswith(".txt"):
        return file_bytes.decode("utf-8", errors="replace")
    if name.endswith(IMAGE_EXTENSIONS):
        return extract_image_text(file_bytes)
    raise ExtractionError("unsupported_type", "Only PDF, DOCX, TXT and image files are supported.")


# ---------------------------------------------------------------------------
# Comparing two versions
# ---------------------------------------------------------------------------
def _risk_key(item):
    return " ".join(item["clause"].split()).lower()


def compare_documents(text_a, analysis_a, text_b, analysis_b):
    """Describe what changed between two drafts and how the risk moved."""
    before = split_into_segments(text_a)
    after = split_into_segments(text_b)

    changes = []
    matcher = difflib.SequenceMatcher(a=before, b=after, autojunk=False)
    for tag, a1, a2, b1, b2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        old, new = before[a1:a2], after[b1:b2]
        if tag == "replace":
            # Pair changed sentences up; leftovers count as added or removed.
            for i in range(max(len(old), len(new))):
                if i < len(old) and i < len(new):
                    changes.append({"type": "changed", "before": old[i], "after": new[i]})
                elif i < len(old):
                    changes.append({"type": "removed", "before": old[i], "after": None})
                else:
                    changes.append({"type": "added", "before": None, "after": new[i]})
        elif tag == "delete":
            changes.extend({"type": "removed", "before": s, "after": None} for s in old)
        else:
            changes.extend({"type": "added", "before": None, "after": s} for s in new)

    risky_a = {_risk_key(r): r for r in analysis_a["analysis_results"] if r["risk_score"] > 0}
    risky_b = {_risk_key(r): r for r in analysis_b["analysis_results"] if r["risk_score"] > 0}

    score_a = analysis_a["overall_risk_score"]
    score_b = analysis_b["overall_risk_score"]
    if score_b > score_a:
        direction = "up"
    elif score_b < score_a:
        direction = "down"
    else:
        direction = "same"

    return {
        "score_before": score_a,
        "score_after": score_b,
        "level_before": analysis_a["overall_risk_level"],
        "level_after": analysis_b["overall_risk_level"],
        "direction": direction,
        "new_risks": [r for key, r in risky_b.items() if key not in risky_a],
        "resolved_risks": [r for key, r in risky_a.items() if key not in risky_b],
        "changes": changes,
        "similarity": round(matcher.ratio() * 100),
    }
