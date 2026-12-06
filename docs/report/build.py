"""Build the Project Documentation & Internship Report as DOCX and PDF.

Usage:  python docs/report/build.py
Output: docs/AI_Tender_Copilot_Project_Documentation.docx
        docs/AI_Tender_Copilot_Project_Documentation.pdf
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from docx.enum.text import WD_ALIGN_PARAGRAPH          # noqa: E402
from docx.shared import Cm, Pt, RGBColor                # noqa: E402
from reportlab.lib import colors                        # noqa: E402
from reportlab.pdfgen import canvas as pdfcanvas        # noqa: E402
from reportlab.platypus import PageBreak                # noqa: E402

import figures                                          # noqa: E402
import sections_a as A                                  # noqa: E402
import sections_b as B                                  # noqa: E402
import sections_c as C                                  # noqa: E402
from render import (AMBER, MUTED, NAVY, NAVY_2, PAGE_H, PAGE_W, RED, SLATE,
                    TEAL, DocDOCX, DocPDF)              # noqa: E402

OUT_DIR = HERE.parent
DOCX_PATH = OUT_DIR / "AI_Tender_Copilot_Project_Documentation.docx"
PDF_PATH = OUT_DIR / "AI_Tender_Copilot_Project_Documentation.pdf"

HEADER = "AI Tender & Bid Management Copilot  |  RICOZ INNOVATION"
FOOTER = "Project Documentation & Internship Report  |  RICOZ INNOVATION - Software Engineering Internship"

TITLE_1 = "AI Tender & Bid Management"
TITLE_2 = "Copilot"
SUBTITLE = "An AI-powered tender intelligence, compliance, risk and bid generation platform"
DOC_KIND = "PROJECT DOCUMENTATION & INTERNSHIP REPORT"

META = [
    ("Organisation", "RICOZ INNOVATION"),
    ("Programme", "Software Engineering Internship"),
    ("Project", "Industry project 1"),
    ("Document version", "1.0  |  Final"),
    ("Date", "December 2026"),
]

LINKS = [
    ("Live application", "tender-copilot-woad.vercel.app"),
    ("Backend API", "tender-copilot-api-21uz.onrender.com"),
    ("AI service health", "tender-copilot-ai.onrender.com/health"),
    ("Source", "github.com/sangamsingh18/tender-copilot"),
]


# --------------------------------------------------------------------------
def cover_pdf():
    """Paints the cover onto the first page.

    This is a callback for the page template, not a flowable: reportlab gives a
    zero-height flowable a flipped origin, which drew the whole cover off-page.
    """
    def paint(c):
        W, H = PAGE_W, PAGE_H
        px = 28.35  # points per centimetre at the drawing level

        # top accent rule and running label
        c.setFillColor(colors.HexColor("#12A0A8"))
        c.rect(2.0 * px, H - 2.9 * px, 3.2 * px, 0.22 * px, stroke=0, fill=1)
        c.setFillColor(colors.HexColor("#7FA6C6"))
        c.setFont("Helvetica-Bold", 9.2)
        c.drawString(2.0 * px, H - 2.35 * px, DOC_KIND)

        # title block, measured from the top margin
        y = H - 6.4 * px
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 31)
        c.drawString(2.0 * px, y, TITLE_1)
        c.drawString(2.0 * px, y - 1.35 * px, TITLE_2)

        c.setFillColor(colors.HexColor("#12A0A8"))
        c.rect(2.0 * px, y - 2.05 * px, 2.6 * px, 0.075 * px, stroke=0, fill=1)

        c.setFillColor(colors.HexColor("#B7CBDC"))
        c.setFont("Helvetica", 10.6)
        for index, line in enumerate([
            "An AI-powered tender intelligence, compliance,",
            "risk and bid generation platform",
        ]):
            c.drawString(2.0 * px, y - (2.55 + index * 0.52) * px, line)

        # metadata block
        base = H - 14.6 * px
        for index, (label, value) in enumerate(META):
            row = base - index * 1.28 * px
            c.setFillColor(colors.HexColor("#6F93B2"))
            c.setFont("Helvetica", 7.4)
            c.drawString(2.0 * px, row, label.upper())
            c.setFillColor(colors.white)
            c.setFont("Helvetica-Bold", 10.6)
            c.drawString(6.4 * px, row - 0.04 * px, value)

        # deployed services
        c.setFillColor(colors.HexColor("#12A0A8"))
        c.rect(2.0 * px, H - 21.5 * px, 1.2 * px, 0.05 * px, stroke=0, fill=1)
        c.setFillColor(colors.HexColor("#6F93B2"))
        c.setFont("Helvetica", 7.0)
        c.drawString(2.0 * px, H - 22.25 * px, "DEPLOYED SERVICES")
        for index, (label, host) in enumerate(LINKS):
            row = H - 23.45 * px - index * 0.78 * px
            c.setFillColor(colors.HexColor("#8FB2CC"))
            c.setFont("Helvetica", 8.0)
            c.drawString(2.0 * px, row, label)
            c.setFillColor(colors.HexColor("#D3E2EE"))
            c.setFont("Courier", 7.2)
            c.drawString(6.4 * px, row, host)
            # the cover hosts are live links, like every other URL in the report
            c.linkURL(f"https://{host}", (2.0 * px, row - 2, 15.0 * px, row + 9),
                      relative=0, thickness=0)

        # footer band
        c.setFillColor(colors.HexColor("#12314D"))
        c.rect(0, 0, W, 2.6 * px, stroke=0, fill=1)
        c.setFillColor(colors.HexColor("#7FA6C6"))
        c.setFont("Helvetica", 7.4)
        c.drawString(2.0 * px, 1.55 * px,
                     "Prepared for university evaluation and company review")
        c.drawRightString(W - 2.0 * px, 1.55 * px, "RICOZ INNOVATION  |  Internal")
        c.setFillColor(colors.HexColor("#12A0A8"))
        c.rect(2.0 * px, 1.18 * px, 0.9 * px, 0.06 * px, stroke=0, fill=1)

    return paint


# --------------------------------------------------------------------------
def cover_docx(doc):
    """The Word cover is a single full-page table cell shaded navy.

    A run of shaded paragraphs leaves the taller glyph boxes white, so the
    panel is built as one cell with a fixed row height and zero margins.
    """
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.enum.table import WD_ROW_HEIGHT_RULE

    def line(text, size, bold=False, colour="#FFFFFF", space_before=0,
             space_after=0, font="Arial", align=WD_ALIGN_PARAGRAPH.LEFT,
             italic=False):
        para = doc.add_paragraph()
        para.alignment = align
        para.paragraph_format.space_before = Pt(space_before)
        para.paragraph_format.space_after = Pt(space_after)
        para.paragraph_format.line_spacing = 1.0
        run = para.add_run(text)
        run.font.size = Pt(size)
        run.bold = bold
        run.italic = italic
        run.font.name = font
        run.font.color.rgb = RGBColor.from_string(colour.lstrip("#"))
        return para

    table = doc.add_table(rows=1, cols=1)
    table.autofit = False
    cell = table.rows[0].cells[0]
    cell.width = Cm(17.0)
    row = table.rows[0]
    row.height = Cm(24.5)
    row.height_rule = WD_ROW_HEIGHT_RULE.EXACTLY

    tbl_pr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tbl_pr.append(layout)
    margins = OxmlElement("w:tblCellMar")
    for tag, value in (("top", 340), ("left", 0), ("bottom", 0), ("right", 0)):
        el = OxmlElement(f"w:{tag}")
        el.set(qn("w:w"), str(value))
        el.set(qn("w:type"), "dxa")
        margins.append(el)
    tbl_pr.append(margins)

    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), NAVY.lstrip("#"))
    tc_pr.append(shd)

    first = cell.paragraphs[0]
    _fill(first, "PROJECT DOCUMENTATION & INTERNSHIP REPORT", 9.4, "#7FA6C6", True)
    first.paragraph_format.space_before = Pt(2)

    _fill(cell.add_paragraph(), "", 6, "#FFFFFF")
    _fill(cell.add_paragraph(), TITLE_1, 29, "#FFFFFF", True)
    _fill(cell.add_paragraph(), TITLE_2, 29, "#FFFFFF", True)
    rule = cell.add_paragraph()
    rule.paragraph_format.space_before = Pt(8)
    rule.paragraph_format.space_after = Pt(8)
    _fill(rule, "____________", 10, TEAL, True)
    _fill(cell.add_paragraph(), "An AI-powered tender intelligence, compliance,", 10.4, "#B7CBDC")
    _fill(cell.add_paragraph(), "risk and bid generation platform", 10.4, "#B7CBDC")

    for label, value in META:
        gap = cell.add_paragraph()
        gap.paragraph_format.space_before = Pt(9 if label == META[0][0] else 5)
        gap.paragraph_format.space_after = Pt(0)
        _fill(gap, label.upper(), 7.2, "#6F93B2")
        _fill(cell.add_paragraph(), value, 11, "#FFFFFF", True)

    head = cell.add_paragraph()
    head.paragraph_format.space_before = Pt(20)
    head.paragraph_format.space_after = Pt(3)
    _fill(head, "DEPLOYED SERVICES", 7.2, "#6F93B2")
    for label, host in LINKS:
        para = cell.add_paragraph()
        para.paragraph_format.space_after = Pt(2)
        para.paragraph_format.line_spacing = 1.0
        run = para.add_run(f"{label}   ")
        run.font.size = Pt(8.4)
        run.font.name = "Arial"
        run.font.color.rgb = RGBColor.from_string("8FB2CC")
        run2 = para.add_run(host)
        run2.font.size = Pt(8.4)
        run2.font.name = "Courier New"
        run2.font.color.rgb = RGBColor.from_string("D3E2EE")

    foot = cell.add_paragraph()
    foot.paragraph_format.space_before = Pt(14)
    _fill(foot, "Prepared for university evaluation and company review  |  "
                "RICOZ INNOVATION - Internal", 7.6, "#8FB2CC", True)

    line("", 4, space_after=0)


def _fill(para, text, size, colour, bold=False, italic=False, font="Arial"):
    run = para.add_run(text)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.name = font
    run.font.color.rgb = RGBColor.from_string(colour.lstrip("#"))
    return run


# --------------------------------------------------------------------------
def all_blocks():
    return (
        A.block_1_frontmatter()
        + A.block_2_exec()
        + A.block_3_intro()
        + A.block_4_arch()
        + A.block_5_stack()
        + B.block_6_documents()
        + B.block_7_rag()
        + B.block_8_risk()
        + B.block_9_compliance()
        + B.block_10_bid()
        + B.block_11_auth()
        + C.block_12_data()
        + C.block_13_api()
        + C.block_14_deploy()
        + C.block_15_testing()
        + C.block_16_outcomes()
        + C.block_17_conclusion()
        + C.block_18_appendix()
    )


def main():
    print("1/4  rendering figures")
    for path in figures.build_all():
        print("     ", path.name)

    blocks = all_blocks()

    print("2/4  building PDF (two passes for live TOC page numbers)")
    pdf = DocPDF(footer_note=FOOTER, header_title=HEADER)
    pagemap = pdf.build(blocks, PDF_PATH, cover_draw=cover_pdf)

    print("3/4  building DOCX")
    docx = DocDOCX(footer_note=FOOTER, header_title=HEADER, pagemap=pagemap)
    docx.build(blocks, DOCX_PATH, cover_draw=cover_docx)

    print("4/4  done")
    print(f"     PDF : {PDF_PATH}  ({PDF_PATH.stat().st_size / 1024:.0f} KB)")
    print(f"     DOCX: {DOCX_PATH}  ({DOCX_PATH.stat().st_size / 1024:.0f} KB)")
    print(f"     TOC entries resolved: {sum(1 for v in pagemap.values() if v)}/{len(pagemap)}")


if __name__ == "__main__":
    main()
