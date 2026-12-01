"""Direct tests for the Phase 4 extraction pipeline (no HTTP, real fixtures)."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

from app.document_processing import DocumentProcessingError, extract_document  # noqa: E402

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


def load(name):
    with open(os.path.join(FIX, name), "rb") as handle:
        return handle.read()


# ---- PDF -----------------------------------------------------------------
pdf = extract_document("spec-tender.pdf", load("spec-tender.pdf"), "doc-pdf")
check("PDF page count", pdf["pageCount"] == 12, pdf["pageCount"])
check("PDF metadata extracted", pdf["metadata"].get("title") == "Fibre Optic Backbone RFP", pdf["metadata"].get("title"))
check("PDF page 1 full text kept", "Executive Summary" in pdf["pages"][0]["text"] and "fibre optic backbone" in pdf["pages"][0]["text"])
check("PDF page numbers preserved", [p["pageNumber"] for p in pdf["pages"]] == list(range(1, 13)))
check("PDF total characters > 1000", pdf["totalCharacters"] > 1000, pdf["totalCharacters"])

types = {section["type"] for section in pdf["sections"]}
expected_types = {
    "executive_summary", "scope_of_work", "eligibility_criteria", "technical_specifications",
    "financial_requirements", "submission_requirements", "important_deadlines",
    "terms_and_conditions", "penalty_clauses", "payment_terms", "warranty_requirements",
    "evaluation_criteria",
}
check("PDF all 12 section types detected", expected_types.issubset(types), sorted(types))
check("PDF sections have page references", all(s["startPage"] >= 1 for s in pdf["sections"]), len(pdf["sections"]))

cats = {r["category"] for r in pdf["requirements"]}
check("PDF requirements extracted", len(pdf["requirements"]) >= 18, len(pdf["requirements"]))
check("PDF requirement categories", {"Eligibility", "Technical", "Financial", "Legal"}.issubset(cats), sorted(cats))
check("PDF requirement source pages", all(r["sourcePage"] >= 1 for r in pdf["requirements"]))
elig = [r for r in pdf["requirements"] if "five years of experience" in r["sourceText"]]
check("PDF eligibility requirement text preserved", bool(elig))
check("PDF mandatory classification", bool(elig) and elig[0]["mandatory"] == "mandatory", elig[0]["mandatory"] if elig else "")
check("PDF requirement confidence bounded", all(0 < r["confidence"] <= 0.95 for r in pdf["requirements"]))

check("PDF tables detected", len(pdf["tables"]) >= 2, len(pdf["tables"]))
table_text = json.dumps(pdf["tables"])
check("PDF table cell content", "400 Gbps" in table_text and "IEC 60794" in table_text)
check("PDF table page reference", all(t["pageNumber"] >= 1 for t in pdf["tables"]))
check("PDF deadlines extracted", len(pdf["deadlines"]) >= 2, [d["value"] for d in pdf["deadlines"]])
check("PDF quality coverage", pdf["quality"]["textCoverage"] == 1.0, pdf["quality"]["textCoverage"])
check("PDF scanned pages empty", pdf["scannedPages"] == [], pdf["scannedPages"])
check("PDF OCR reported unavailable", pdf["ocr"]["available"] is False, pdf["ocr"]["reason"])

# ---- DOCX ----------------------------------------------------------------
docx_result = extract_document("spec-tender.docx", load("spec-tender.docx"), "doc-docx")
docx_types = {section["type"] for section in docx_result["sections"]}
check("DOCX paragraphs extracted", "240 square metres" in docx_result["pages"][0]["text"])
check("DOCX headings via styles", {"executive_summary", "scope_of_work", "eligibility_criteria"}.issubset(docx_types), sorted(docx_types))
check("DOCX tables extracted", len(docx_result["tables"]) >= 1, len(docx_result["tables"]))
docx_table = json.dumps(docx_result["tables"])
check("DOCX table cell contents", "Deck panels" in docx_table and "240" in docx_table)
check("DOCX headers/footers", "confidential" in json.dumps(docx_result["metadata"]).lower() and "CIB-2027-014" in json.dumps(docx_result["metadata"]))
check("DOCX metadata", docx_result["metadata"].get("title") == "Bridge Rehabilitation Works", docx_result["metadata"].get("title"))
check("DOCX requirements", len(docx_result["requirements"]) >= 6, len(docx_result["requirements"]))
check("DOCX eligibility classified", any(r["category"] == "Eligibility" for r in docx_result["requirements"]))
check("DOCX deadline extracted", any("2027" in d["value"] for d in docx_result["deadlines"]), [d["value"] for d in docx_result["deadlines"]])
check("DOCX page count >= 1", docx_result["pageCount"] >= 1, docx_result["pageCount"])

# ---- scanned / mixed -----------------------------------------------------
try:
    extract_document("scanned.pdf", load("scanned.pdf"), "doc-scan")
    check("Scanned-only PDF without OCR fails clearly", False, "no error raised")
except DocumentProcessingError as exc:
    check("Scanned-only PDF without OCR fails clearly", "No extractable text" in exc.message, exc.message)

mixed = extract_document("mixed.pdf", load("mixed.pdf"), "doc-mixed")
check("Mixed PDF keeps both pages", mixed["pageCount"] == 2, mixed["pageCount"])
check("Mixed PDF text page extracted", "digitally generated" in mixed["pages"][0]["text"])
check("Mixed PDF scanned page flagged", mixed["scannedPages"] == [2], mixed["scannedPages"])
check("Mixed PDF OCR warning surfaced", any("OCR" in w for w in mixed["warnings"]), mixed["warnings"][:3])
check("Mixed PDF OCR not claimed", mixed["ocr"]["appliedPages"] == [], mixed["ocr"]["appliedPages"])

# ---- large ---------------------------------------------------------------
large = extract_document("large.pdf", load("large.pdf"), "doc-large")
check("Large PDF all pages", large["pageCount"] == 120, large["pageCount"])
check("Large PDF text kept", large["totalCharacters"] > 15000, large["totalCharacters"])
check("Large PDF sections", len(large["sections"]) == 120, len(large["sections"]))
check("Large PDF requirements capped", 0 < len(large["requirements"]) <= 400, len(large["requirements"]))

# ---- empty ---------------------------------------------------------------
try:
    extract_document("empty.pdf", load("empty.pdf"), "doc-empty")
    check("Empty PDF rejected", False, "no error raised")
except DocumentProcessingError as exc:
    check("Empty PDF rejected", "No extractable text" in exc.message, exc.message)

print()
print(f"{passed}/{passed + len(failed)} checks passed")
if failed:
    print("FAILED:", failed)
    sys.exit(1)
