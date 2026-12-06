"""Content DSL helpers: tiny functions that emit renderer blocks."""
from __future__ import annotations

from pathlib import Path

ASSETS = Path(__file__).resolve().parent / "assets"


def h1(number, text, key=None, space_before=0):
    return {"type": "h1", "number": number, "text": text, "key": key,
            "space_before": space_before}


def h2(number, text, key=None):
    return {"type": "h2", "number": number, "text": text, "key": key}


def h3(text, key=None):
    return {"type": "h3", "text": text, "key": key}


def sub(*args):
    """Run-in bold lead-in paragraph.

    `sub(title, paragraph)` renders a paragraph; `sub(title, bullets([...]))` and
    `sub(title, numbered([...]))` render the lead-in followed by that list.
    """
    title, body = args
    if isinstance(body, dict) and body.get("type") in ("bullets", "numbered"):
        return {"type": "sub", "title": title, "text": "", "list": body}
    return {"type": "sub", "title": title, "text": body}


def p(text, style="body", space_after=4.5):
    return {"type": "para", "text": text, "style": style, "space_after": space_after}


def lead(text):
    return p(text, style="lead")


def bullets(items):
    return {"type": "bullets", "items": items}


def numbered(items, start=1):
    return {"type": "numbered", "items": items, "start": start}


def table(columns, rows, caption=None, number=None, widths=None,
          first_col_bold=False, space_after=8):
    return {"type": "table", "columns": columns, "rows": rows, "caption": caption,
            "number": number, "widths": widths, "first_col_bold": first_col_bold,
            "space_after": space_after}


def figure(filename, caption, number, width_cm=16.6):
    return {"type": "figure", "path": ASSETS / filename, "caption": caption,
            "number": number, "width_cm": width_cm}


def callout(title, text, kind="info"):
    return {"type": "callout", "title": title, "text": text, "kind": kind}


def code(text, caption=None):
    return {"type": "code", "text": text, "caption": caption}


def pagebreak():
    return {"type": "pagebreak"}


def toc(entries):
    return {"type": "toc", "entries": entries}


def spacer(height=8):
    return {"type": "spacer", "height": height}
