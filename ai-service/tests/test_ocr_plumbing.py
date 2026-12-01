"""OCR plumbing test with a stub engine.

This does NOT prove real Tesseract OCR: no Tesseract binary exists on this
machine. It only verifies that the pipeline requests OCR for low-text pages,
merges recognised text, keeps page numbering and records failures.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

from app import config  # noqa: E402
import app.document_processing.extractor as extractor  # noqa: E402

FIX = os.environ.get("PHASE4_FIXTURES") or os.path.join(HERE, "fixtures")
passed = 0
failed = []


def check(name, condition, detail=""):
    global passed
    if condition:
        passed += 1
        print(f"PASS  {name}  [{detail}]")
    else:
        failed.append(name)
        print(f"FAIL  {name}  [{detail}]")


class StubEngine:
    name = "stub-tesseract"

    def __init__(self, text, error=None):
        self.text = text
        self.error = error

    def available(self):
        return True

    def recognize(self, image_bytes, language="eng"):
        return {"text": self.text, "error": self.error, "engine": "stub"}

    def describe(self):
        return {"engine": self.name, "available": True, "reason": ""}


with open(os.path.join(FIX, "mixed.pdf"), "rb") as handle:
    mixed = handle.read()

# --- successful OCR merge -------------------------------------------------
config.OCR_ENABLED = True
extractor.get_ocr_engine = lambda: StubEngine("Bidders shall provide a valid registration certificate.")
result = extractor.extract_document("mixed.pdf", mixed, "stub-ok")
page2 = result["pages"][1]
check("OCR applied to scanned page", page2["ocrApplied"] is True, page2["ocrStatus"])
check("OCR text merged into page", "registration certificate" in page2["text"], page2["text"][:50])
check("OCR keeps original page number", page2["pageNumber"] == 2, page2["pageNumber"])
check("Digital page untouched", "digitally generated" in result["pages"][0]["text"], "")
check("OCR applied pages reported", result["ocr"]["appliedPages"] == [2], result["ocr"]["appliedPages"])
check("OCR pages counted in quality", result["quality"]["ocrPages"] == 1, result["quality"]["ocrPages"])
check("OCR requirement extracted", any("registration certificate" in r["sourceText"] for r in result["requirements"]), len(result["requirements"]))

# --- OCR failure is recorded, not fatal ----------------------------------
extractor.get_ocr_engine = lambda: StubEngine("", error="tesseract crashed")
failed_result = extractor.extract_document("mixed.pdf", mixed, "stub-fail")
page2f = failed_result["pages"][1]
check("OCR failure keeps document", failed_result["status"] == "completed", failed_result["status"])
check("OCR failure recorded on page", page2f["ocrStatus"] == "failed", page2f["ocrStatus"])
check("OCR failure warning surfaced", any("OCR failed" in w for w in failed_result["warnings"]), failed_result["warnings"][:3])
check("OCR failure not claimed as applied", page2f["ocrApplied"] is False, page2f["ocrApplied"])
check("OCR failure counted", failed_result["ocr"]["failedPages"][0]["pageNumber"] == 2, failed_result["ocr"]["failedPages"])

print()
print(f"{passed}/{passed + len(failed)} checks passed (stub engine, not real OCR)")
if failed:
    print("FAILED:", failed)
    sys.exit(1)
