"""Builds realistic Phase 4 test documents (PDF + DOCX + scans + large + empty)."""
import os
from pathlib import Path

import docx
import pymupdf as fitz

# Fixtures are generated next to this file (git-ignored) unless overridden.
OUT = os.environ.get("PHASE4_FIXTURES") or str(Path(__file__).resolve().parent / "fixtures")
os.makedirs(OUT, exist_ok=True)


def heading(page, text, x=60, y=80, size=16):
    page.insert_text((x, y), text, fontsize=size, fontname="hebo")
    return y + size + 8


def body(page, text, x=60, y=100, size=10):
    page.insert_text((x, y), text, fontsize=size, fontname="helv")
    return y + size + 6


def draw_table(page, rows, x=60, y=300, col_width=140, row_height=22):
    cols = max(len(row) for row in rows)
    for r in range(len(rows) + 1):
        page.draw_line((x, y + r * row_height), (x + cols * col_width, y + r * row_height))
    for c in range(cols + 1):
        page.draw_line((x + c * col_width, y), (x + c * col_width, y + len(rows) * row_height))
    for r, row in enumerate(rows):
        for c, cell in enumerate(row):
            page.insert_text(
                (x + c * col_width + 5, y + r * row_height + 15),
                str(cell),
                fontsize=8,
                fontname="helv",
            )
    return y + len(rows) * row_height


PDF_PAGES = [
    (
        "1. Executive Summary",
        [
            "This request for proposal covers the design, supply and commissioning of a fibre optic backbone.",
            "The bidder shall deliver a complete solution including documentation and training.",
        ],
    ),
    (
        "2. Scope of Work",
        [
            "The contractor must install 120 km of fibre cable along the eastern corridor.",
            "All work shall be completed in accordance with the approved project plan.",
        ],
    ),
    (
        "3. Eligibility Criteria",
        [
            "Bidders shall have a minimum of five years of experience in fibre optic installation.",
            "The bidder must provide a valid network installation licence.",
            "Bidders should be registered with the national telecom authority.",
        ],
    ),
    (
        "4. Technical Specifications",
        [
            "The system shall support a minimum capacity of 400 Gbps per link.",
            "All equipment must comply with IEC 60794 and ISO 9001 standards.",
        ],
    ),
    (
        "5. Financial Requirements",
        [
            "The bidder shall submit a bid security of 2,500 USD in the form of a bank guarantee.",
            "Prices must be quoted in USD and remain valid for 120 days.",
        ],
    ),
    (
        "6. Submission Requirements",
        [
            "Bidders must submit the technical proposal and financial proposal in separate sealed envelopes.",
            "The signed and stamped certificate of incorporation shall be attached as Annex A.",
        ],
    ),
    (
        "7. Important Deadlines",
        [
            "The submission deadline is 15 March 2027 and no late bids will be accepted.",
            "Clarification requests must be sent before 01 February 2027.",
        ],
    ),
    (
        "8. Terms and Conditions",
        [
            "The contract shall be governed by the laws of the buyer's jurisdiction.",
            "The supplier must maintain confidentiality of all project data.",
        ],
    ),
    (
        "9. Penalty Clauses",
        [
            "Liquidated damages of 0.5 percent per week shall apply for late delivery.",
            "A penalty shall be levied for each unresolved defect after acceptance.",
        ],
    ),
    (
        "10. Payment Terms",
        [
            "Payment shall be made within 30 days of receipt of a valid invoice.",
            "A 10 percent retention fee will apply until final acceptance.",
        ],
    ),
    (
        "11. Warranty Requirements",
        [
            "The contractor shall provide a 24 month warranty on all supplied equipment.",
            "A defect liability period of 12 months applies after commissioning.",
        ],
    ),
    (
        "12. Evaluation Criteria",
        [
            "Bids will be evaluated using a 70/30 technical and financial scoring model.",
            "The bidder must score at least 70 points on the technical evaluation.",
        ],
    ),
]


def build_spec_pdf(path):
    doc = fitz.open()
    doc.set_metadata(
        {
            "title": "Fibre Optic Backbone RFP",
            "author": "Metro Transit Authority",
            "subject": "Request for proposal - fibre optic backbone",
            "keywords": "fibre, rfp, tender",
        }
    )
    for index, (title, lines) in enumerate(PDF_PAGES):
        page = doc.new_page()
        y = heading(page, title)
        for line in lines:
            y = body(page, line, y=y)
        page.insert_text((60, 760), f"Page {index + 1} of {len(PDF_PAGES)}", fontsize=8)
        if index == 3:
            draw_table(
                page,
                [
                    ["Parameter", "Requirement"],
                    ["Capacity", "400 Gbps"],
                    ["Standard", "IEC 60794"],
                ],
                y=y + 20,
            )
        if index == 4:
            draw_table(
                page,
                [
                    ["Item", "Amount", "Currency"],
                    ["Bid security", "2500", "USD"],
                    ["Retention", "10%", "USD"],
                ],
                y=y + 20,
            )
    doc.save(path, garbage=3, deflate=True)
    doc.close()
    return path


def build_docx(path):
    document = docx.Document()
    core = document.core_properties
    core.title = "Bridge Rehabilitation Works"
    core.author = "City Infrastructure Department"
    core.subject = "Tender document"
    core.keywords = "bridge, rehabilitation"

    section = document.sections[0]
    section.header.paragraphs[0].text = "City Infrastructure Department - Confidential"
    section.footer.paragraphs[0].text = "Tender CIB-2027-014"

    document.add_heading("Executive Summary", level=1)
    document.add_paragraph(
        "This tender covers rehabilitation of the central bridge including deck replacement."
    )
    document.add_heading("Scope of Work", level=1)
    document.add_paragraph("The contractor shall replace 240 square metres of bridge decking.")
    document.add_paragraph("All works must be completed within 180 calendar days.")
    document.add_heading("Eligibility Criteria", level=1)
    document.add_paragraph(
        "Bidders shall demonstrate at least ten years of experience in bridge construction."
    )
    document.add_paragraph("The bidder must hold a valid structural engineering licence.")
    document.add_heading("Technical Specifications", level=2)
    document.add_paragraph("Concrete strength must comply with Eurocode 2 requirements.")
    document.add_paragraph(
        "The supplier shall submit material certificates for all structural steel."
    )
    document.add_heading("Financial Requirements", level=1)
    document.add_paragraph("A tender security of 5,000 USD must be provided.")
    document.add_heading("Important Deadlines", level=1)
    document.add_paragraph("The submission deadline is 30 April 2027.")
    document.add_heading("Schedule of Quantities", level=2)
    table = document.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    data = [
        ["Item", "Quantity", "Unit"],
        ["Deck panels", "240", "m2"],
        ["Steel beams", "18", "tonnes"],
        ["Expansion joints", "6", "units"],
    ]
    for r, row in enumerate(data):
        for c, value in enumerate(row):
            table.cell(r, c).text = value
    document.add_heading("Evaluation Criteria", level=1)
    document.add_paragraph(
        "Bids will be evaluated on technical compliance and total price using a 60/40 weighting."
    )
    document.save(path)
    return path


def build_scanned(path, mixed=False):
    if mixed:
        source = fitz.open()
        page = source.new_page()
        heading(page, "1. Scope of Work")
        body(page, "The contractor shall deliver the scanning service within 30 days.", y=110)
        body(page, "Bidders must provide two references.", y=130)
        pix = page.get_pixmap(dpi=150)
        png = pix.tobytes("png")
        source.close()

        doc = fitz.open()
        text_page = doc.new_page()
        heading(text_page, "1. Scope of Work")
        body(text_page, "This page contains a digitally generated scope statement.", y=110)
        image_page = doc.new_page()
        image_page.insert_image(fitz.Rect(0, 0, image_page.rect.width, image_page.rect.height), stream=png)
        doc.save(path)
        doc.close()
        return path

    source = fitz.open()
    page = source.new_page()
    heading(page, "1. Eligibility Criteria")
    body(page, "Bidders shall provide a valid registration certificate.", y=110)
    body(page, "Bidders must have five years of relevant experience.", y=130)
    pix = page.get_pixmap(dpi=150)
    png = pix.tobytes("png")
    source.close()

    doc = fitz.open()
    scan_page = doc.new_page()
    scan_page.insert_image(fitz.Rect(0, 0, scan_page.rect.width, scan_page.rect.height), stream=png)
    doc.save(path)
    doc.close()
    return path


def build_large(path, pages=120):
    doc = fitz.open()
    for index in range(pages):
        page = doc.new_page()
        y = heading(page, f"{index + 1}. Technical Specifications")
        y = body(page, "The supplier shall provide calibration certificates for all instruments.", y=y)
        y = body(page, "All equipment must comply with the applicable IEC standards.", y=y)
        y = body(page, "The contractor must deliver spare parts within 15 working days.", y=y)
        page.insert_text((60, 760), f"Page {index + 1} of {pages}", fontsize=8)
    doc.save(path)
    doc.close()
    return path


def build_empty(path):
    doc = fitz.open()
    doc.new_page()
    doc.new_page()
    doc.save(path)
    doc.close()
    return path


if __name__ == "__main__":
    print(build_spec_pdf(f"{OUT}/spec-tender.pdf"))
    print(build_docx(f"{OUT}/spec-tender.docx"))
    print(build_scanned(f"{OUT}/scanned.pdf"))
    print(build_scanned(f"{OUT}/mixed.pdf", mixed=True))
    print(build_large(f"{OUT}/large.pdf"))
    print(build_empty(f"{OUT}/empty.pdf"))
