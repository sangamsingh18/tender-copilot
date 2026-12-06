"""Dual renderer: one document model -> DOCX (python-docx) and PDF (reportlab).

Fonts
-----
The DOCX declares Arial / Courier New. Arial is metric-compatible with
Helvetica, which is what the PDF writer uses, so both outputs break lines in
almost exactly the same places and the table of contents page numbers stay
consistent between the two artefacts.
"""
from __future__ import annotations

import io
import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor, Emu
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT, TA_RIGHT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Frame, Image,
                                KeepTogether, NextPageTemplate, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle,
                                Flowable)

# --------------------------------------------------------------------------
# Brand palette
# --------------------------------------------------------------------------
NAVY = "#0B2239"
NAVY_2 = "#173B5C"
TEAL = "#0E7C86"
AMBER = "#9A6A12"
RED = "#9B2C2C"
SLATE = "#41505F"
MUTED = "#6B7A88"
RULE = "#C9D4DE"
FILL = "#F4F7FA"
FILL_ALT = "#EBF1F6"
TEAL_FILL = "#E4F1F2"
AMBER_FILL = "#FBF2E2"
RED_FILL = "#FBEAEA"

PAGE_W, PAGE_H = A4
MARGIN_L = MARGIN_R = 2.0 * cm
MARGIN_T = 2.3 * cm
MARGIN_B = 2.1 * cm
CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R

BODY_SIZE = 9.5

_METRIC_FONTS = {"Helvetica": "Helvetica", "Helvetica-Bold": "Helvetica-Bold",
                 "Courier": "Courier", "Helvetica-Oblique": "Helvetica-Oblique"}


def _metrics_font(name):
    return _METRIC_FONTS.get(name, "Helvetica")
LEADING = 13.2


# --------------------------------------------------------------------------
# Inline markup: **bold**, *italic*, `mono`, [label](url)
# --------------------------------------------------------------------------
TOKEN = re.compile(
    r"(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|(?<!\*)\*(?!\*)[^*]+\*(?!\*))"
)


def parse_inline(text):
    """-> list of (text, dict(bold/italic/mono/href))."""
    out = []
    for piece in TOKEN.split(text):
        if not piece:
            continue
        if piece.startswith("**") and piece.endswith("**"):
            out.append((piece[2:-2], {"bold": True}))
        elif piece.startswith("`") and piece.endswith("`"):
            out.append((piece[1:-1], {"mono": True}))
        elif piece.startswith("[") and "](" in piece:
            label, url = piece[1:-1].split("](", 1)
            out.append((label, {"href": url, "link": True}))
        elif piece.startswith("*") and piece.endswith("*") and len(piece) > 2:
            out.append((piece[1:-1], {"italic": True}))
        else:
            out.append((piece, {}))
    return out


def plain(text):
    return "".join(seg for seg, _ in parse_inline(text))


def esc(text):
    return (text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


# ==========================================================================
# PDF RENDERER
# ==========================================================================
class Mark(Flowable):
    """Zero-height flowable that records the page a heading lands on."""

    def __init__(self, key, title, level, pagemap, outlines):
        super().__init__()
        self.key, self.title, self.level = key, title, level
        self.pagemap, self.outlines = pagemap, outlines
        self.width = 0

    def wrap(self, availWidth, availHeight):
        self.width = availWidth
        return (0, 0)

    def draw(self):
        page = self.canv.getPageNumber()
        self.pagemap[self.key] = page
        self.canv.bookmarkPage(self.key)
        self.canv.addOutlineEntry(self.title, self.key, level=self.level, closed=False)
        self.outlines.append((self.level, self.title, self.key, page))


class HRule(Flowable):
    def __init__(self, width, colour=RULE, thickness=0.6, space_before=0, space_after=0):
        super().__init__()
        self.w, self.colour, self.t = width, colour, thickness
        self.sb, self.sa = space_before, space_after

    def wrap(self, aw, ah):
        return (aw, self.t + self.sb + self.sa)

    def draw(self):
        self.canv.setStrokeColor(colors.HexColor(self.colour))
        self.canv.setLineWidth(self.t)
        self.canv.line(0, self.sa, self.w, self.sa)


class Callout(Flowable):
    """Tinted box with an accent bar, a bold title and wrapped body text."""

    def __init__(self, title, text, kind="info", width=CONTENT_W):
        super().__init__()
        self.title, self.text, self.kind, self.width = title, text, kind, width
        palette = {
            "info": (TEAL, TEAL_FILL),
            "note": (NAVY_2, FILL_ALT),
            "warn": (AMBER, AMBER_FILL),
            "risk": (RED, RED_FILL),
        }
        self.accent, self.fill = palette.get(kind, palette["info"])
        self.par = Paragraph(
            text,
            ParagraphStyle(
                "callout", fontName="Helvetica", fontSize=8.7, leading=12.0,
                textColor=colors.HexColor(SLATE), alignment=TA_LEFT,
            ),
        )

    def wrap(self, aw, ah):
        self.width = aw
        inner = aw - 22
        self.th = 0
        if self.title:
            self.th = 17
        self.bh = self.par.wrap(inner, ah)[1]
        self.height = self.bh + self.th + 14
        return (aw, self.height)

    def draw(self):
        c = self.canv
        c.setFillColor(colors.HexColor(self.fill))
        c.setStrokeColor(colors.HexColor(self.fill))
        c.roundRect(0, 0, self.width, self.height, 3, stroke=0, fill=1)
        c.setFillColor(colors.HexColor(self.accent))
        c.rect(0, 0, 3.2, self.height, stroke=0, fill=1)
        y = self.height - 6
        if self.title:
            c.setFillColor(colors.HexColor(self.accent))
            c.setFont("Helvetica-Bold", 8.7)
            c.drawString(14, self.height - 15, esc(self.title).upper())
            y = self.height - self.th - 4
        self.par.drawOn(c, 14, y - self.bh + 2)


class Figure(Flowable):
    def __init__(self, path, width_cm=16.6):
        super().__init__()
        self.path = str(path)
        img_w = width_cm * cm
        from PIL import Image as PILImage

        with PILImage.open(self.path) as im:
            px_w, px_h = im.size
        self.w = min(img_w, CONTENT_W)
        self.h = self.w * px_h / px_w
        self.min_w = 0.74 * self.w

    def wrap(self, aw, ah):
        self.w = min(self.w, aw)
        # Shrink to sit at the foot of the current page, but never below 74 %
        # of the design width - the diagrams carry 7.5 pt labels.
        limit = ah - 26
        if limit > 0 and self.h > limit and self.h > 0:
            scale = limit / self.h
            if self.w * scale >= self.min_w:
                self.w *= scale
                self.h = limit
        return (self.w, self.h)

    def draw(self):
        self.canv.drawImage(self.path, 0, 0, width=self.w, height=self.h,
                            preserveAspectRatio=True, mask="auto")


class CodeBlock(Flowable):
    def __init__(self, text, width=CONTENT_W):
        super().__init__()
        self.lines = text.split("\n")
        self.width = width
        self.lh = 10.2

    def wrap(self, aw, ah):
        self.width = aw
        self.height = len(self.lines) * self.lh + 12
        return (aw, self.height)

    def draw(self):
        c = self.canv
        c.setFillColor(colors.HexColor("#F5F7F9"))
        c.setStrokeColor(colors.HexColor(RULE))
        c.setLineWidth(0.5)
        c.roundRect(0, 0, self.width, self.height, 2.5, stroke=1, fill=1)
        c.setFillColor(colors.HexColor(SLATE))
        c.setFont("Courier", 7.4)
        y = self.height - 12
        for line in self.lines:
            c.drawString(9, y, line)
            y -= self.lh


def _pstyle(name, size=BODY_SIZE, leading=LEADING, font="Helvetica", colour=SLATE,
            align=TA_JUSTIFY, space_before=0, space_after=4.5, left=0, first=0,
            bullet=None, keep=False):
    return ParagraphStyle(
        name, fontName=font, fontSize=size, leading=leading,
        textColor=colors.HexColor(colour), alignment=align,
        spaceBefore=space_before, spaceAfter=space_after,
        leftIndent=left, firstLineIndent=first, bulletIndent=left - 10,
        bulletFontName=font, bulletFontSize=size, keepWithNext=keep,
    )


class DocPDF:
    def __init__(self, footer_note, header_title):
        self.footer_note = footer_note
        self.header_title = header_title
        self.cover_paint = None
        self.pagemap = {}
        self.outlines = []
        self.section_of_page = {}
        self._current_section = ""

    # -- page furniture ---------------------------------------------------
    def _cover(self, canv, doc):
        canv.saveState()
        canv.setFillColor(colors.HexColor(NAVY))
        canv.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
        canv.setFillColor(colors.HexColor(TEAL))
        canv.rect(0, PAGE_H - 0.9 * cm, PAGE_W, 0.9 * cm, stroke=0, fill=1)
        canv.setFillColor(colors.HexColor("#0F2C46"))
        canv.rect(0, 0, PAGE_W, 3.0 * cm, stroke=0, fill=1)
        if self.cover_paint:
            # Painted here rather than from a flowable: a zero-height flowable is
            # placed with a flipped origin and draws off the page.
            self.cover_paint(canv)
        canv.restoreState()

    def _furniture(self, canv, doc):
        canv.saveState()
        page = canv.getPageNumber()
        # header
        canv.setFont("Helvetica", 7.3)
        canv.setFillColor(colors.HexColor(MUTED))
        canv.drawString(MARGIN_L, PAGE_H - 1.42 * cm, self.header_title)
        section = self.section_of_page.get(page, "")
        if section:
            canv.drawRightString(PAGE_W - MARGIN_R, PAGE_H - 1.42 * cm,
                                 section.upper())
        canv.setStrokeColor(colors.HexColor(RULE))
        canv.setLineWidth(0.5)
        canv.line(MARGIN_L, PAGE_H - 1.62 * cm, PAGE_W - MARGIN_R, PAGE_H - 1.62 * cm)
        # footer
        canv.line(MARGIN_L, MARGIN_B - 0.42 * cm, PAGE_W - MARGIN_R, MARGIN_B - 0.42 * cm)
        canv.setFont("Helvetica", 7.3)
        canv.setFillColor(colors.HexColor(MUTED))
        canv.drawString(MARGIN_L, MARGIN_B - 0.86 * cm, self.footer_note)
        canv.setFont("Helvetica", 7.3)
        canv.setFillColor(colors.HexColor(MUTED))
        canv.drawRightString(PAGE_W - MARGIN_R, MARGIN_B - 0.86 * cm, "page")
        canv.setFont("Helvetica-Bold", 8.2)
        canv.setFillColor(colors.HexColor(NAVY))
        canv.drawRightString(PAGE_W - MARGIN_R + 1.35 * cm, MARGIN_B - 0.86 * cm, f"{page:02d}")
        canv.restoreState()

    # -- build ------------------------------------------------------------
    def _compute_sections(self):
        pages = [p for p in self.pagemap.values()]
        if not pages:
            return
        last = max(pages)
        h1s = [(page, title) for level, title, _key, page in self.outlines if level == 0]
        h1s.sort()
        for page in range(1, last + 1):
            current = ""
            for hpage, title in h1s:
                if hpage <= page:
                    current = title
                else:
                    break
            self.section_of_page[page] = current

    def build(self, blocks, out_path, cover_draw=None):
        import tempfile

        tmp = Path(tempfile.mkdtemp()) / "pass1.pdf"
        self.pagemap, self.outlines, self.section_of_page = {}, [], {}
        self._render(blocks, tmp, cover_draw)
        self._compute_sections()
        kept = dict(self.pagemap)
        self._render(blocks, out_path, cover_draw)
        self.pagemap = kept
        return self.pagemap

    def _render(self, blocks, out_path, cover_draw=None):
        doc = BaseDocTemplate(
            str(out_path), pagesize=A4,
            leftMargin=MARGIN_L, rightMargin=MARGIN_R,
            topMargin=MARGIN_T, bottomMargin=MARGIN_B,
            title="AI Tender & Bid Management Copilot - Project Documentation",
            author="RICOZ INNOVATION - Software Engineering Internship",
            subject="Project Documentation & Internship Report",
        )
        cover_frame = Frame(0, 0, PAGE_W, PAGE_H, id="cover",
                            leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        body_frame = Frame(MARGIN_L, MARGIN_B, CONTENT_W,
                           PAGE_H - MARGIN_T - MARGIN_B, id="body",
                           leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        doc.addPageTemplates([
            PageTemplate(id="cover", frames=[cover_frame], onPage=self._cover),
            PageTemplate(id="body", frames=[body_frame], onPage=self._furniture),
        ])
        story = []
        if cover_draw:
            self.cover_paint = cover_draw()
            story.append(NextPageTemplate("body"))
            story.append(PageBreak())
        story += self.flowables(blocks)
        doc.build(story)
        return self.pagemap

    # -- block -> flowables ----------------------------------------------
    def flowables(self, blocks):
        styles = {
            "h1": _pstyle("h1", 15.2, 19, "Helvetica-Bold", NAVY, TA_LEFT,
                          space_before=2, space_after=3),
            "h2": _pstyle("h2", 11.2, 14.5, "Helvetica-Bold", NAVY, TA_LEFT,
                          space_before=10, space_after=3.5),
            "h3": _pstyle("h3", 9.7, 13, "Helvetica-Bold", TEAL, TA_LEFT,
                          space_before=7.5, space_after=2.5),
            "body": _pstyle("body"),
            "lead": _pstyle("lead", 10.1, 14.4, "Helvetica", NAVY_2, TA_JUSTIFY,
                            space_after=6),
            "bullet": _pstyle("bullet", BODY_SIZE, 12.9, "Helvetica", SLATE, TA_LEFT,
                              space_after=2.6, left=13, bullet="•"),
            "num": _pstyle("num", BODY_SIZE, 12.9, "Helvetica", SLATE, TA_LEFT,
                           space_after=2.6, left=16),
            "sub": _pstyle("sub", BODY_SIZE, 13.0, "Helvetica", SLATE, TA_JUSTIFY,
                           space_before=4.5, space_after=3.6),
            "caption": _pstyle("caption", 8.0, 10.4, "Helvetica-Oblique", MUTED,
                               TA_CENTER, space_before=3, space_after=8),
            "tablecap": _pstyle("tablecap", 8.0, 10.4, "Helvetica-Bold", NAVY,
                                TA_LEFT, space_before=2, space_after=3.5),
            "cell": _pstyle("cell", 7.9, 10.2, "Helvetica", SLATE, TA_LEFT, space_after=0),
            "cellb": _pstyle("cellb", 7.9, 10.2, "Helvetica-Bold", NAVY, TA_LEFT, space_after=0),
            "head": _pstyle("head", 7.9, 10.2, "Helvetica-Bold", "#FFFFFF", TA_LEFT, space_after=0),
        }
        out = []
        fig_counter = 0
        tbl_counter = 0
        num_counter = [0]

        frame_height = PAGE_H - MARGIN_T - MARGIN_B
        for index, block in enumerate(blocks):
            kind = block["type"]
            if kind == "pagebreak":
                nxt = next((b for b in blocks[index + 1:]
                            if b["type"] not in ("spacer", "pagebreak")), None)
                if nxt is not None and nxt["type"] == "h1":
                    # A chapter opens on a fresh page only when the current page
                    # is more than a third full; otherwise it flows on. This
                    # keeps the report dense instead of leaving stub pages.
                    out.append(CondPageBreak(frame_height * 0.42))
                else:
                    out.append(PageBreak())
            elif kind in ("h1", "h2", "h3"):
                text = block["text"]
                key = block.get("key") or re.sub(r"[^a-z0-9]+", "-", plain(text).lower()).strip("-")
                level = {"h1": 0, "h2": 1, "h3": 2}[kind]
                if kind == "h1":
                    num_counter[0] = num_counter[0] + 1
                    label = f"{block.get('number', '')}  {plain(text)}".strip()
                    self._current_section = plain(text)
                else:
                    label = plain(text)
                if block.get("number") and kind != "h1":
                    label = f"{block['number']}  {plain(text)}"
                out.append(CondPageBreak(96 if kind == "h2" else 76))
                out.append(Mark(key, label, level, self.pagemap, self.outlines))
                if kind == "h1":
                    out.append(Spacer(1, block.get("space_before", 2)))
                    para = Paragraph(self._h1_markup(block, label), styles["h1"])
                    rule = HRule(CONTENT_W, TEAL, 1.4, 0, 7)
                    out.append(KeepTogether([para, rule]))
                elif kind == "h2":
                    out.append(Paragraph(esc(label), styles["h2"]))
                else:
                    out.append(Paragraph(esc(label), styles["h3"]))
            elif kind == "para":
                out.append(Paragraph(self._markup(block["text"]), styles[block.get("style", "body")]))
            elif kind == "sub":
                tail = self._markup(block.get("text") or "")
                out.append(Paragraph(
                    f'<font color="{NAVY}"><b>{esc(block["title"])}.</b></font> {tail}',
                    styles["sub"]))
                inner = block.get("list")
                if inner:
                    # The lead-in is its own paragraph, so a nested list restarts
                    # its numbering explicitly rather than inheriting a counter.
                    start = 1 if inner["type"] != "bullets" else None
                    for index, item in enumerate(inner["items"], start=start or 1):
                        if inner["type"] == "bullets":
                            out.append(Paragraph(self._markup(item), styles["bullet"],
                                                 bulletText="•"))
                        else:
                            st = ParagraphStyle(f"sn{index}", parent=styles["num"],
                                                bulletFontName="Helvetica-Bold")
                            out.append(Paragraph(self._markup(item), st,
                                                 bulletText=f"{index}."))
            elif kind == "bullets":
                for item in block["items"]:
                    out.append(Paragraph(self._markup(item), styles["bullet"], bulletText="•"))
            elif kind == "numbered":
                for index, item in enumerate(block["items"], start=block.get("start", 1)):
                    st = ParagraphStyle(f"n{index}", parent=styles["num"], bulletFontName="Helvetica-Bold")
                    out.append(Paragraph(self._markup(item), st, bulletText=f"{index}."))
            elif kind == "table":
                tbl_counter += 1
                caption = block.get("caption")
                out.append(CondPageBreak(96))
                if caption:
                    out.append(Paragraph(
                        f"Table {block.get('number', tbl_counter)}. {esc(caption)}",
                        styles["tablecap"]))
                out.append(self._table(block, styles))
                out.append(Spacer(1, block.get("space_after", 8)))
            elif kind == "figure":
                fig_counter += 1
                fig = Figure(block["path"], block.get("width_cm", 16.6))
                cap = (f"Figure {block.get('number', fig_counter)}. "
                       f"{esc(block.get('caption', ''))}")
                # A figure may shrink, but never below 62 % of its design width:
                # the diagrams carry 7.5 pt labels and must stay legible.
                out.append(CondPageBreak(min(0.74 * fig.h + 22, frame_height * 0.72)))
                out.append(fig)
                out.append(Paragraph(cap, styles["caption"]))
            elif kind == "callout":
                out.append(Spacer(1, 2))
                out.append(Callout(block.get("title", ""), self._markup(block["text"]),
                                   block.get("kind", "info")))
                out.append(Spacer(1, 8))
            elif kind == "code":
                if block.get("caption"):
                    out.append(Paragraph(esc(block["caption"]), styles["tablecap"]))
                out.append(CodeBlock(block["text"]))
                out.append(Spacer(1, 8))
            elif kind == "spacer":
                out.append(CondPageBreak(block.get("height", 8) + 26))
                out.append(Spacer(1, block.get("height", 8)))
            elif kind == "toc":
                out.extend(self._toc(block, styles))
        return out

    def _h1_markup(self, block, label):
        number = block.get("number")
        title = plain(block["text"])
        if number:
            return (f'<font color="{TEAL}" size="15.2"><b>{number}</b></font>'
                    f'<font color="{NAVY}">   {esc(title)}</font>')
        return f'<font color="{NAVY}">{esc(title)}</font>'

    def _markup(self, text):
        parts = []
        for seg, fmt in parse_inline(text):
            s = esc(seg)
            if fmt.get("mono"):
                s = f'<font name="Courier" size="8.4" color="#173B5C">{s}</font>'
            if fmt.get("bold"):
                s = f"<b>{s}</b>"
            if fmt.get("italic"):
                s = f"<i>{s}</i>"
            if fmt.get("href"):
                s = f'<a href="{fmt["href"]}" color="#0E7C86"><u>{s}</u></a>'
            parts.append(s)
        return "".join(parts)

    def _cell_markup(self, text, col_w):
        """Table cells shrink long unbreakable tokens instead of hyphenating them.

        A token such as ``partially_non_compliant`` cannot wrap without a break
        point, so it is measured and, where necessary, set at a smaller size.
        """
        avail = col_w - 10  # 5 pt padding on each side
        out = []
        for seg, fmt in parse_inline(text):
            piece = esc(seg)
            if fmt.get("mono"):
                size, name = 8.4, "Courier"
            else:
                size, name = 7.9, "Helvetica-Bold" if fmt.get("bold") else "Helvetica"
            weight = "Bold" if fmt.get("bold") else ""
            token = max(seg.split(), key=len, default="")
            if token:
                font = _metrics_font(name)
                while size > 5.6 and stringWidth(token, font, size) > avail:
                    size -= 0.25
            piece = f'<font name="{name}" size="{size:.2f}">{piece}</font>'
            if fmt.get("bold"):
                piece = f"<b>{piece}</b>"
            if fmt.get("italic"):
                piece = f"<i>{piece}</i>"
            if fmt.get("href"):
                piece = f'<a href="{fmt["href"]}" color="#0E7C86"><u>{piece}</u></a>'
            out.append(piece)
        return "".join(out)

    def _table(self, block, styles):
        columns = block["columns"]
        widths = block.get("widths")
        if widths:
            total = sum(widths)
            col_widths = [CONTENT_W * w / total for w in widths]
        else:
            col_widths = [CONTENT_W / len(columns)] * len(columns)

        data = [[Paragraph(esc(c), styles["head"]) for c in columns]]
        for row in block["rows"]:
            cells = []
            for index, cell in enumerate(row):
                style = styles["cellb"] if index == 0 and block.get("first_col_bold") else styles["cell"]
                cells.append(Paragraph(self._cell_markup(cell, col_widths[index]), style))
            data.append(cells)

        table = Table(data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
        style = [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(NAVY)),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4.2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4.2),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("LINEBELOW", (0, 0), (-1, -1), 0.45, colors.HexColor("#D8E0E8")),
            ("LINEBELOW", (0, 0), (-1, 0), 0.9, colors.HexColor(NAVY)),
            ("BOX", (0, 0), (-1, -1), 0.45, colors.HexColor("#D8E0E8")),
        ]
        for index in range(1, len(data)):
            if index % 2 == 0:
                style.append(("BACKGROUND", (0, index), (-1, index), colors.HexColor(FILL)))
        table.setStyle(TableStyle(style))
        return table

    def _toc_panel(self, entries, width):
        """One column of the contents: (title, page) rows in a 2-column table."""
        data = []
        for level, number, title, key in entries:
            page = self.pagemap.get(key, "")
            label = f"{number}   {title}" if number else title
            if level == 0:
                title_par = Paragraph(
                    f'<b><font color="{NAVY}">{esc(label)}</font></b>',
                    _pstyle("toc0", 8.6, 10.6, "Helvetica-Bold", NAVY, TA_LEFT,
                            space_after=0))
            else:
                title_par = Paragraph(
                    f'<font color="{SLATE}">{esc(label)}</font>',
                    _pstyle("toc1", 7.7, 9.6, "Helvetica", SLATE, TA_LEFT,
                            space_after=0, left=11))
            page_par = Paragraph(
                f'<font color="{NAVY}"><b>{page}</b></font>' if page else "",
                _pstyle("tocp", 7.7, 10.2, "Helvetica-Bold", NAVY, TA_RIGHT, space_after=0))
            data.append([title_par, page_par])

        table = Table(data, colWidths=[width - 1.15 * cm, 1.15 * cm], hAlign="LEFT")
        style = [
            ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
            ("TOPPADDING", (0, 0), (-1, -1), 1.3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 1.3),
            ("LEFTPADDING", (0, 0), (0, -1), 0),
            ("LEFTPADDING", (1, 0), (1, -1), 2),
            ("LINEBELOW", (0, 0), (-1, -2), 0.3, colors.HexColor("#E7EDF2")),
        ]
        for index, (level, *_rest) in enumerate(entries):
            if level == 0:
                style.append(("TOPPADDING", (0, index), (-1, index), 4.6))
        table.setStyle(TableStyle(style))
        return table

    def _toc(self, block, styles):
        entries = block["entries"]
        if len(entries) <= 44:
            return [self._toc_panel(entries, CONTENT_W)]

        # Two balanced panels, split at a chapter boundary so no chapter is
        # ever cut in half between the columns.
        half = len(entries) // 2
        split = min(range(len(entries) - 1, 20, -1),
                    key=lambda i: (abs(i - half), 1 if entries[i][0] == 0 else 0))
        if entries[split][0] != 0:
            split += 1
        left, right = entries[:split], entries[split:]
        gutter = 0.9 * cm
        width = (CONTENT_W - gutter) / 2

        data = [[self._toc_panel(left, width), "", self._toc_panel(right, width), ""]]
        table = Table(data, colWidths=[width, gutter / 2, width, gutter / 2], hAlign="LEFT")
        table.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
        return [table]


# ==========================================================================
# DOCX RENDERER
# ==========================================================================
def _shade(cell, hex_colour):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_colour.lstrip("#"))
    tc_pr.append(shd)


def _cell_margins(table, top=60, bottom=60, left=90, right=90):
    tbl_pr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for tag, value in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        node = OxmlElement(f"w:{tag}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tbl_pr.append(mar)


def _borders(table, colour="D8E0E8", size=4, inside=True):
    tbl_pr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    edges = ["top", "left", "bottom", "right"]
    if inside:
        edges += ["insideH", "insideV"]
    for edge in edges:
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), colour)
        borders.append(el)
    tbl_pr.append(borders)


def _add_hyperlink(paragraph, url, text, bold=False, size=None, colour=TEAL):
    part = paragraph.part
    r_id = part.relate_to(url, RT.HYPERLINK, is_external=True)
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), r_id)
    new_run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")
    colour_el = OxmlElement("w:color")
    colour_el.set(qn("w:val"), colour.lstrip("#"))
    r_pr.append(colour_el)
    u = OxmlElement("w:u")
    u.set(qn("w:val"), "single")
    r_pr.append(u)
    if bold:
        r_pr.append(OxmlElement("w:b"))
    if size:
        sz = OxmlElement("w:sz")
        sz.set(qn("w:val"), str(int(size * 2)))
        r_pr.append(sz)
    new_run.append(r_pr)
    t = OxmlElement("w:t")
    t.set(qn("xml:space"), "preserve")
    t.text = text
    new_run.append(t)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)


def _field(paragraph, instr, cached="1", size=8.0, bold=True):
    run = paragraph.add_run()
    run.font.size = Pt(size)
    run.bold = bold
    run.font.name = "Arial"
    run.font.color.rgb = RGBColor.from_string(NAVY.lstrip("#"))
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr_el = OxmlElement("w:instrText")
    instr_el.set(qn("xml:space"), "preserve")
    instr_el.text = f" PAGEREF {instr} \\h "
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    text_el = OxmlElement("w:t")
    text_el.text = str(cached)
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr_el)
    run._r.append(sep)
    run._r.append(text_el)
    run._r.append(end)


def _bookmark(paragraph, name, ident):
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), str(ident))
    start.set(qn("w:name"), name)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), str(ident))
    paragraph._p.insert(0, start)
    paragraph._p.append(end)


def _para_spacing(p, before=0, after=4, line=1.16):
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = line


_TBLPR_ORDER = ["tblStyle", "tblpPr", "tblOverlap", "bidiVisual", "tblStyleRowBandSize",
                "tblStyleColBandSize", "tblW", "jc", "tblCellSpacing", "tblInd",
                "tblBorders", "shd", "tblLayout", "tblCellMar", "tblLook",
                "tblCaption", "tblDescription"]


def _fix_table_widths(doc):
    """Make tblGrid and tblW agree with the per-cell widths.

    python-docx writes ``w:tcW`` on each cell but leaves the table grid at a
    nominal width; with fixed layout Word sizes columns from the grid, so the
    tables would render a third of their intended width.
    """
    from docx.shared import Twips
    for tbl in doc.element.body.iter(qn("w:tbl")):
        grid = tbl.find(qn("w:tblGrid"))
        rows = tbl.findall(qn("w:tr"))
        if grid is None or not rows:
            continue
        widths = []
        for tc in rows[0].findall(qn("w:tc")):
            tc_pr = tc.find(qn("w:tcPr"))
            w = None
            if tc_pr is not None:
                tcw = tc_pr.find(qn("w:tcW"))
                if tcw is not None:
                    w = tcw.get(qn("w:w"))
            widths.append(int(w) if w and w.isdigit() else None)
        if not widths or None in widths:
            continue
        for gc, w in zip(grid.findall(qn("w:gridCol")), widths):
            gc.set(qn("w:w"), str(w))
        tbl_pr = tbl.find(qn("w:tblPr"))
        if tbl_pr is not None:
            tbl_w = tbl_pr.find(qn("w:tblW"))
            if tbl_w is None:
                tbl_w = OxmlElement("w:tblW")
                tbl_pr.insert(0, tbl_w)
            tbl_w.set(qn("w:type"), "dxa")
            tbl_w.set(qn("w:w"), str(sum(widths)))


def _normalise_tables(doc):
    """Put every tblPr child in schema order and drop duplicates.

    OOXML is sequence-validated: a tblCellMar before a tblLayout, or a second
    tblLayout, makes strict consumers ignore the whole property block. The
    helper functions above append as they go, so the order is restored here
    once, immediately before the file is written.
    """
    for tbl_pr in list(doc.element.body.iter(qn("w:tblPr"))):
        seen = {}
        for child in list(tbl_pr):
            tag = child.tag.split("}")[-1]
            if tag in seen:
                tbl_pr.remove(child)
            else:
                seen[tag] = child
        for child in list(tbl_pr):
            tbl_pr.remove(child)
        for tag in _TBLPR_ORDER:
            if tag in seen:
                tbl_pr.append(seen[tag])
        for tag, child in seen.items():
            if tag not in _TBLPR_ORDER:
                tbl_pr.append(child)


class DocDOCX:
    def __init__(self, footer_note, header_title, pagemap):
        self.footer_note = footer_note
        self.header_title = header_title
        self.pagemap = pagemap
        self.doc = None
        self.bookmark_id = 100

    def _style(self, name, size, bold=False, colour=SLATE, font="Arial",
               italic=False, before=0, after=4, line=1.16, align=None):
        styles = self.doc.styles
        try:
            st = styles[name]
        except KeyError:
            from docx.enum.style import WD_STYLE_TYPE
            st = styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        st.font.name = font
        st.font.size = Pt(size)
        st.font.bold = bold
        st.font.italic = italic
        st.font.color.rgb = RGBColor.from_string(colour.lstrip("#"))
        st.paragraph_format.space_before = Pt(before)
        st.paragraph_format.space_after = Pt(after)
        st.paragraph_format.line_spacing = line
        if align is not None:
            st.paragraph_format.alignment = align
        rpr = st.element.get_or_add_rPr()
        rfonts = OxmlElement("w:rFonts")
        for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            rfonts.set(qn(attr), font)
        rpr.append(rfonts)
        return st

    def _header_footer(self):
        section = self.doc.sections[0]
        # The cover carries no running header or footer.
        section.different_first_page_header_footer = True
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.left_margin = Cm(2.0)
        section.right_margin = Cm(2.0)
        section.top_margin = Cm(2.3)
        section.bottom_margin = Cm(2.1)
        section.header_distance = Cm(1.1)
        section.footer_distance = Cm(1.0)

        header = section.header
        hp = header.paragraphs[0]
        hp.text = ""
        tab_stops = hp.paragraph_format.tab_stops
        tab_stops.add_tab_stop(Cm(17.0), WD_ALIGN_PARAGRAPH.RIGHT)
        run = hp.add_run(self.header_title)
        run.font.size = Pt(7.5)
        run.font.name = "Arial"
        run.font.color.rgb = RGBColor.from_string(MUTED.lstrip("#"))
        run2 = hp.add_run("\t")
        run2.font.size = Pt(7.5)
        _para_spacing(hp, 0, 2, 1.0)
        self._bottom_border(hp, RULE)

        footer = section.footer
        fp = footer.paragraphs[0]
        fp.text = ""
        fp.paragraph_format.tab_stops.add_tab_stop(Cm(17.0), WD_ALIGN_PARAGRAPH.RIGHT)
        run = fp.add_run(self.footer_note)
        run.font.size = Pt(7.5)
        run.font.name = "Arial"
        run.font.color.rgb = RGBColor.from_string(MUTED.lstrip("#"))
        fp.add_run("\t")
        page_run = fp.add_run("page ")
        page_run.font.size = Pt(7.5)
        page_run.font.name = "Arial"
        page_run.font.color.rgb = RGBColor.from_string(MUTED.lstrip("#"))
        np = OxmlElement("w:fldSimple")
        np.set(qn("w:instr"), "PAGE")
        r = OxmlElement("w:r")
        rpr = OxmlElement("w:rPr")
        sz = OxmlElement("w:sz"); sz.set(qn("w:val"), "17"); rpr.append(sz)
        b = OxmlElement("w:b"); rpr.append(b)
        r.append(rpr)
        t = OxmlElement("w:t"); t.text = "1"
        r.append(t)
        np.append(r)
        fp._p.append(np)
        _para_spacing(fp, 0, 0, 1.0)

    def _bottom_border(self, paragraph, colour):
        ppr = paragraph._p.get_or_add_pPr()
        borders = OxmlElement("w:pBdr")
        bottom = OxmlElement("w:bottom")
        bottom.set(qn("w:val"), "single")
        bottom.set(qn("w:sz"), "4")
        bottom.set(qn("w:space"), "4")
        bottom.set(qn("w:color"), colour.lstrip("#"))
        borders.append(bottom)
        ppr.append(borders)

    def _fill_paragraph(self, p, text, size, colour=SLATE, bold=False, italic=False,
                        font="Arial"):
        for seg, fmt in parse_inline(text):
            if fmt.get("href"):
                _add_hyperlink(p, fmt["href"], seg,
                               bold=fmt.get("bold", False) or bold, size=size)
                continue
            run = p.add_run(seg)
            run.font.name = "Courier New" if fmt.get("mono") else font
            run.font.size = Pt(size - 0.9 if fmt.get("mono") else size)
            run.bold = fmt.get("bold", False) or bold
            run.italic = fmt.get("italic", False) or italic
            run.font.color.rgb = RGBColor.from_string(colour.lstrip("#"))

    def build(self, blocks, out_path, cover_draw=None):
        self.doc = Document()
        core = self.doc.core_properties
        core.title = "AI Tender & Bid Management Copilot - Project Documentation"
        core.author = "RICOZ INNOVATION - Software Engineering Internship"
        core.subject = "Project Documentation & Internship Report"
        core.category = "Internship Report"
        core.comments = ("First industry-level software engineering project. "
                         "RICOZ INNOVATION.")
        self._header_footer()
        self._style("Normal", 9.6, colour=SLATE, after=4.5, line=1.16)
        self._style("H1", 15.5, True, NAVY, before=4, after=6, line=1.0)
        self._style("H2", 11.6, True, NAVY, before=11, after=4, line=1.0)
        self._style("H3", 10.0, True, TEAL, before=8, after=3, line=1.0)
        self._style("Caption", 8.2, colour=MUTED, italic=True, before=2, after=9,
                    align=WD_ALIGN_PARAGRAPH.CENTER)
        self._style("TableCap", 8.2, True, NAVY, before=4, after=3)
        self._style("Cell", 8.1, colour=SLATE, after=0, line=1.0)
        self._style("CellBold", 8.1, True, NAVY, after=0, line=1.0)
        self._style("CellHead", 8.1, True, "#FFFFFF", after=0, line=1.0)
        self._style("Code", 7.6, colour=SLATE, font="Courier New", after=0, line=1.0)

        if cover_draw:
            cover_draw(self.doc)
            self.doc.add_page_break()

        num_counter = [0]
        fig_counter = 0
        tbl_counter = 0
        used = [0.0]  # rough fraction of the current page already filled

        for index, block in enumerate(blocks):
            kind = block["type"]
            if kind == "pagebreak":
                nxt = next((b for b in blocks[index + 1:]
                            if b["type"] not in ("spacer", "pagebreak")), None)
                if nxt is not None and nxt["type"] == "h1" and used[0] < 0.42:
                    # Mirror the PDF rule: a chapter flows on when the page is
                    # still mostly empty, and starts a fresh page otherwise.
                    continue
                self.doc.add_page_break()
                used[0] = 0.0
            elif kind == "h1":
                num_counter[0] = num_counter[0] + 1
                p = self.doc.add_paragraph(style="H1")
                if block.get("number"):
                    num_run = p.add_run(f"{block['number']}   ")
                    num_run.bold = True
                    num_run.font.size = Pt(15.5)
                    num_run.font.name = "Arial"
                    num_run.font.color.rgb = RGBColor.from_string(TEAL.lstrip("#"))
                self._fill_paragraph(p, block["text"], 15.5, NAVY, bold=True)
                key = block.get("key") or re.sub(r"[^a-z0-9]+", "-",
                                                 plain(block["text"]).lower()).strip("-")
                _bookmark(p, key, self.bookmark_id)
                self.bookmark_id += 1
                self._bottom_border(p, TEAL)
            elif kind in ("h2", "h3"):
                p = self.doc.add_paragraph(style="H2" if kind == "h2" else "H3")
                if block.get("number"):
                    num_run = p.add_run(f"{block['number']}   ")
                    num_run.bold = True
                    num_run.font.size = Pt(11.6 if kind == "h2" else 10.0)
                    num_run.font.name = "Arial"
                    num_run.font.color.rgb = RGBColor.from_string(
                        TEAL.lstrip("#") if kind == "h2" else MUTED.lstrip("#"))
                self._fill_paragraph(p, block["text"], 11.6 if kind == "h2" else 10.0,
                                     NAVY if kind == "h2" else TEAL, bold=True)
                key = block.get("key") or re.sub(r"[^a-z0-9]+-",
                                                 "-", plain(block["text"]).lower()).strip("-")
                _bookmark(p, key, self.bookmark_id)
                self.bookmark_id += 1
            elif kind == "para":
                style = block.get("style", "Normal")
                p = self.doc.add_paragraph(style="Normal")
                if style == "lead":
                    self._fill_paragraph(p, block["text"], 10.3, NAVY_2)
                    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                else:
                    self._fill_paragraph(p, block["text"], 9.6)
                    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                _para_spacing(p, 0, block.get("space_after", 4.5), 1.16)
            elif kind == "sub":
                p = self.doc.add_paragraph(style="Normal")
                p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                _para_spacing(p, 5, 3.6, 1.16)
                title_run = p.add_run(f"{block['title']}.  ")
                title_run.bold = True
                title_run.font.size = Pt(9.6)
                title_run.font.name = "Arial"
                title_run.font.color.rgb = RGBColor.from_string(NAVY.lstrip("#"))
                self._fill_paragraph(p, block.get("text") or "", 9.6)
                inner = block.get("list")
                if inner:
                    for index, item in enumerate(inner["items"], start=1):
                        lead = "•  " if inner["type"] == "bullets" else f"{index}.  "
                        body = self.doc.add_paragraph(style="Normal")
                        body.paragraph_format.left_indent = Cm(0.72)
                        body.paragraph_format.first_line_indent = Cm(-0.46)
                        body.paragraph_format.space_after = Pt(2.4)
                        body.paragraph_format.line_spacing = 1.14
                        marker = body.add_run(lead)
                        marker.bold = True
                        marker.font.size = Pt(9.6)
                        marker.font.name = "Arial"
                        marker.font.color.rgb = RGBColor.from_string(TEAL.lstrip("#"))
                        self._fill_paragraph(body, item, 9.6)
            elif kind == "bullets":
                for item in block["items"]:
                    p = self.doc.add_paragraph(style="Normal")
                    p.paragraph_format.left_indent = Cm(0.64)
                    p.paragraph_format.first_line_indent = Cm(-0.34)
                    p.paragraph_format.space_after = Pt(2.4)
                    p.paragraph_format.line_spacing = 1.14
                    bullet = p.add_run("•  ")
                    bullet.font.color.rgb = RGBColor.from_string(TEAL.lstrip("#"))
                    bullet.bold = True
                    bullet.font.size = Pt(9.6)
                    self._fill_paragraph(p, item, 9.6)
            elif kind == "numbered":
                for index, item in enumerate(block["items"], start=block.get("start", 1)):
                    p = self.doc.add_paragraph(style="Normal")
                    p.paragraph_format.left_indent = Cm(0.72)
                    p.paragraph_format.first_line_indent = Cm(-0.52)
                    p.paragraph_format.space_after = Pt(2.4)
                    p.paragraph_format.line_spacing = 1.14
                    bullet = p.add_run(f"{index}.  ")
                    bullet.font.color.rgb = RGBColor.from_string(TEAL.lstrip("#"))
                    bullet.bold = True
                    bullet.font.size = Pt(9.6)
                    self._fill_paragraph(p, item, 9.6)
            elif kind == "table":
                tbl_counter += 1
                if block.get("caption"):
                    cap = self.doc.add_paragraph(style="TableCap")
                    self._fill_paragraph(
                        cap, f"Table {block.get('number', tbl_counter)}. {block['caption']}",
                        8.2, NAVY, bold=True)
                self._docx_table(block)
                self.doc.add_paragraph().paragraph_format.space_after = Pt(2)
            elif kind == "figure":
                fig_counter += 1
                p = self.doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_before = Pt(4)
                p.paragraph_format.space_after = Pt(2)
                width_cm = block.get("width_cm", 16.6)
                p.add_run().add_picture(str(block["path"]), width=Cm(width_cm))
                cap = self.doc.add_paragraph(style="Caption")
                self._fill_paragraph(
                    cap, f"Figure {block.get('number', fig_counter)}. {block.get('caption', '')}",
                    8.2, MUTED, italic=True)
            elif kind == "callout":
                self._callout(block)
            elif kind == "code":
                if block.get("caption"):
                    cap = self.doc.add_paragraph(style="TableCap")
                    self._fill_paragraph(cap, block["caption"], 8.2, NAVY, bold=True)
                tbl = self.doc.add_table(rows=1, cols=1)
                tbl.alignment = WD_TABLE_ALIGNMENT.LEFT
                _borders(tbl, "D8E0E8", 4, inside=False)
                _cell_margins(tbl, 80, 80, 120, 120)
                cell = tbl.rows[0].cells[0]
                _shade(cell, "#F6F8FA")
                cell.width = Cm(17.0)
                lines = block["text"].split("\n")
                for index, line in enumerate(lines):
                    para = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
                    run = para.add_run(line)
                    run.font.name = "Courier New"
                    run.font.size = Pt(7.4)
                    run.font.color.rgb = RGBColor.from_string(SLATE.lstrip("#"))
                    _para_spacing(para, 0, 0, 1.0)
                self.doc.add_paragraph().paragraph_format.space_after = Pt(4)
            elif kind == "toc":
                self._docx_toc(block)
                used[0] = 0.95

            if kind in ("para", "sub", "bullets", "numbered", "callout"):
                body = block.get("text") or ""
                body += " ".join(block.get("items") or [])
                used[0] += (len(body) / 95.0 + 1) / 46.0
            elif kind == "table":
                used[0] += (len(block.get("rows") or []) * 1.9 + 3) / 46.0
            elif kind == "figure":
                used[0] += 0.55
            elif kind == "code":
                used[0] += len(block["text"].split("\n")) / 46.0
            elif kind == "h1":
                used[0] += 0.08
            elif kind in ("h2", "h3"):
                used[0] += 0.05
        _fix_table_widths(self.doc)
        _normalise_tables(self.doc)
        self.doc.save(str(out_path))

    def _two_col_table(self, pairs, head=None, widths=(8.5, 8.5)):
        """A side-by-side table used for the two-panel contents pages."""
        rows = max(len(pairs[0]), len(pairs[1]))
        table = self.doc.add_table(rows=rows, cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.LEFT
        table.autofit = False
        _borders(table, "FFFFFF", 0, inside=False)
        _cell_margins(table, 0, 0, 0, 120)
        for index, width in enumerate(widths):
            for cell in table.columns[index].cells:
                cell.width = Cm(width)
        for r in range(rows):
            for c in range(2):
                cell = table.rows[r].cells[c]
                para = cell.paragraphs[0]
                _para_spacing(para, 0, 0, 1.0)
                if r >= len(pairs[c]):
                    continue
                level, number, title, key = pairs[c][r]
                page = self.pagemap.get(key, "")
                label = f"{number}   {title}" if number else title
                if level == 0:
                    para.paragraph_format.space_before = Pt(5)
                    run = para.add_run(label)
                    run.bold = True
                    run.font.size = Pt(8.6)
                    run.font.name = "Arial"
                    run.font.color.rgb = RGBColor.from_string(NAVY.lstrip("#"))
                else:
                    para.paragraph_format.left_indent = Cm(0.3)
                    run = para.add_run(label)
                    run.font.size = Pt(8.0)
                    run.font.name = "Arial"
                    run.font.color.rgb = RGBColor.from_string(SLATE.lstrip("#"))
                tab = para.add_run("\t")
                tab.font.size = Pt(8.0)
                # A live PAGEREF, so the printed number re-resolves against the
                # document's own pagination instead of the PDF's estimate.
                _field(para, key, page or "1", size=8.0, bold=True)
        return table

    def _docx_table(self, block):
        columns = block["columns"]
        rows = block["rows"]
        table = self.doc.add_table(rows=1 + len(rows), cols=len(columns))
        table.alignment = WD_TABLE_ALIGNMENT.LEFT
        table.autofit = False
        _borders(table)
        _cell_margins(table, 46, 46, 80, 80)
        widths = block.get("widths")
        if widths:
            total = sum(widths)
            col_widths = [17.0 * w / total for w in widths]
        else:
            col_widths = [17.0 / len(columns)] * len(columns)
        for index, width in enumerate(col_widths):
            for cell in table.columns[index].cells:
                cell.width = Cm(width)

        for index, name in enumerate(columns):
            cell = table.rows[0].cells[index]
            _shade(cell, NAVY)
            para = cell.paragraphs[0]
            run = para.add_run(name)
            run.bold = True
            run.font.size = Pt(8.1)
            run.font.name = "Arial"
            run.font.color.rgb = RGBColor.from_string("FFFFFF")
            _para_spacing(para, 0, 0, 1.0)
        for r_index, row in enumerate(rows, start=1):
            for c_index, value in enumerate(row):
                cell = table.rows[r_index].cells[c_index]
                if r_index % 2 == 1:
                    _shade(cell, "#F5F8FA")
                para = cell.paragraphs[0]
                _para_spacing(para, 0, 0, 1.02)
                self._fill_paragraph(para, value, 8.1,
                                     NAVY if (c_index == 0 and block.get("first_col_bold")) else SLATE,
                                     bold=(c_index == 0 and block.get("first_col_bold", False)))

    def _callout(self, block):
        palette = {
            "info": (TEAL, TEAL_FILL),
            "note": (NAVY_2, "#EDF2F7"),
            "warn": (AMBER, AMBER_FILL),
            "risk": (RED, RED_FILL),
        }
        accent, fill = palette.get(block.get("kind", "info"), palette["info"])
        table = self.doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.LEFT
        _borders(table, accent.lstrip("#"), 4, inside=False)
        _cell_margins(table, 100, 100, 130, 130)
        cell = table.rows[0].cells[0]
        cell.width = Cm(17.0)
        _shade(cell, fill.lstrip("#"))
        if block.get("title"):
            para = cell.paragraphs[0]
            run = para.add_run(block["title"].upper())
            run.bold = True
            run.font.size = Pt(8.4)
            run.font.name = "Arial"
            run.font.color.rgb = RGBColor.from_string(accent.lstrip("#"))
            _para_spacing(para, 0, 2, 1.0)
            para = cell.add_paragraph()
        else:
            para = cell.paragraphs[0]
        _para_spacing(para, 0, 0, 1.14)
        self._fill_paragraph(para, block["text"], 8.7)
        spacer = self.doc.add_paragraph()
        spacer.paragraph_format.space_after = Pt(4)

    def _docx_toc(self, block):
        entries = block["entries"]
        if len(entries) > 44:
            # Two balanced columns, split on a chapter boundary, mirroring the
            # single-page contents of the PDF edition.
            half = len(entries) // 2
            split = min(range(len(entries) - 1, 20, -1),
                        key=lambda i: (abs(i - half), 1 if entries[i][0] == 0 else 0))
            if entries[split][0] != 0:
                split += 1
            table = self._two_col_table([entries[:split], entries[split:]])
            for row in table.rows:
                for cell in row.cells:
                    for para in cell.paragraphs:
                        para.paragraph_format.tab_stops.add_tab_stop(
                            Cm(7.6), WD_ALIGN_PARAGRAPH.RIGHT, leader=2)
            return
        for level, number, title, key in entries:
            p = self.doc.add_paragraph()
            p.paragraph_format.space_after = Pt(2.2 if level else 5)
            p.paragraph_format.space_before = Pt(5 if level == 0 else 0)
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.tab_stops.add_tab_stop(
                Cm(16.6), WD_ALIGN_PARAGRAPH.RIGHT, leader=2)  # dots
            if level == 1:
                p.paragraph_format.left_indent = Cm(0.55)
            label = f"{number}   {title}" if number else title
            if level == 0:
                run = p.add_run(label)
                run.bold = True
                run.font.size = Pt(9.6)
                run.font.name = "Arial"
                run.font.color.rgb = RGBColor.from_string(NAVY.lstrip("#"))
            else:
                run = p.add_run(label)
                run.font.size = Pt(8.7)
                run.font.name = "Arial"
                run.font.color.rgb = RGBColor.from_string(SLATE.lstrip("#"))
            p.add_run("\t")
            _field(p, key, self.pagemap.get(key, "1"))
