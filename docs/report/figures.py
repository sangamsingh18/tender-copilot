"""Diagram generation for the Tender Copilot project report.

All figures are drawn deterministically with matplotlib so the report can be
regenerated from source at any time (no hand-made binary assets).
"""
from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

OUT = Path(__file__).resolve().parent / "assets"
OUT.mkdir(parents=True, exist_ok=True)

NAVY = "#0B2239"
NAVY_SOFT = "#E8EEF5"
TEAL = "#0E7C86"
TEAL_SOFT = "#E2F1F2"
AMBER = "#9A6A12"
AMBER_SOFT = "#FBF0DC"
RED = "#9B2C2C"
RED_SOFT = "#FBE9E9"
SLATE = "#41505F"
GREY_LINE = "#8C98A4"
PAPER = "#FFFFFF"

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 8, "axes.linewidth": 0})


def _canvas(width, height, ylim=(0, 100)):
    fig, ax = plt.subplots(figsize=(width, height), dpi=220)
    ax.set_xlim(0, 100)
    ax.set_ylim(*ylim)
    ax.axis("off")
    fig.patch.set_facecolor(PAPER)
    return fig, ax


SOFT_FOR = {NAVY: NAVY_SOFT, TEAL: TEAL_SOFT, AMBER: AMBER_SOFT, RED: RED_SOFT,
            SLATE: "#F1F3F6"}


def box(ax, x, y, w, h, title, lines=(), *, edge=NAVY, face=None, title_color=None,
        radius=1.4, title_size=8.0, body_size=6.2, spacing=3.5):
    """Rounded box with a bold title and evenly spaced body lines, vertically centred."""
    face = face or SOFT_FOR.get(edge, NAVY_SOFT)
    ax.add_patch(
        FancyBboxPatch(
            (x, y), w, h,
            boxstyle=f"round,pad=0,rounding_size={radius}",
            linewidth=1.1, edgecolor=edge, facecolor=face, zorder=3,
        )
    )
    color = title_color or edge
    n = len(lines)
    title_h = title_size * 0.42 * (title.count("\n") + 1)
    gap = 1.9 if n else 0.0
    # Shrink line spacing when the box is short so text never leaves the frame.
    while (n or "\n" in title) and title_h + gap + n * spacing > h - 2.4 and spacing > 2.0:
        spacing -= 0.2
    block = title_h + gap + (n * spacing if n else 0.0)
    top = y + h / 2 + block / 2
    ax.text(x + w / 2, top - title_h / 2, title, ha="center", va="center",
            fontsize=title_size, fontweight="bold", color=color, zorder=4,
            linespacing=1.25)
    for index, line in enumerate(lines):
        ax.text(x + w / 2, top - title_h - gap - spacing * index, line,
                ha="center", va="center", fontsize=body_size, color=SLATE, zorder=4)


def arrow(ax, start, end, label=None, *, color=TEAL, rad=0.0, width=1.2,
          label_offset=(0, 2.4), label_size=6.2, dashed=False, both=False):
    ax.add_patch(
        FancyArrowPatch(
            start, end,
            arrowstyle="<|-|>" if both else "-|>",
            mutation_scale=9, linewidth=width, color=color,
            connectionstyle=f"arc3,rad={rad}",
            linestyle="--" if dashed else "-",
            zorder=2, shrinkA=1, shrinkB=1,
        )
    )
    if label:
        ax.text(
            (start[0] + end[0]) / 2 + label_offset[0],
            (start[1] + end[1]) / 2 + label_offset[1],
            label, ha="center", va="center", fontsize=label_size, color=color,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.25", facecolor=PAPER, edgecolor="none"),
            zorder=5,
        )


def band(ax, x, y, w, h, label, *, color=NAVY, fill="#F7F9FC"):
    ax.add_patch(
        FancyBboxPatch(
            (x, y), w, h,
            boxstyle="round,pad=0,rounding_size=2",
            linewidth=0.9, linestyle=(0, (4, 2)), edgecolor=color, facecolor=fill,
            zorder=1,
        )
    )
    ax.text(x + 2.0, y + h - 2.6, label, ha="left", va="center", fontsize=6.4,
            fontweight="bold", color=color, alpha=0.95, zorder=5)


def save(fig, name):
    path = OUT / name
    fig.savefig(path, bbox_inches="tight", pad_inches=0.10, facecolor=PAPER)
    plt.close(fig)
    return path


# ---------------------------------------------------------------------------
def architecture():
    fig, ax = _canvas(9.4, 6.0)

    band(ax, 1, 74, 98, 22, "TIER 1  |  PRESENTATION  (Vercel edge CDN)")
    box(ax, 3, 77.5, 30, 14, "React 19 SPA",
        ["Vite 7 | Redux Toolkit", "Tailwind CSS 3 | Router 7"], edge=NAVY)
    box(ax, 36, 77.5, 26, 14, "Admin Console",
        ["Users | Tenders", "Activity audit"], edge=NAVY)
    box(ax, 65, 77.5, 31, 14, "Axios + SSE client",
        ["Bearer session token", "Event-stream parser"], edge=NAVY)

    band(ax, 1, 39, 98, 27, "TIER 2  |  API GATEWAY & BUSINESS LOGIC  (Render Docker)")
    box(ax, 3, 42, 29, 19, "Node.js 20 + Express 5",
        ["Helmet | CORS | rate limits", "Owner scoping | RBAC", "Mongoose 9 ODM"],
        edge=TEAL, body_size=6.0)
    box(ax, 36, 55, 26, 6, "Local document storage", [], edge=TEAL, title_size=7.0)
    box(ax, 36, 42, 26, 10, "MongoDB Atlas", ["23 collections | owner-scoped"],
        edge=TEAL, title_size=7.2, body_size=5.9)
    box(ax, 66, 42, 30, 19, "Business services",
        ["Documents | Indexing | Chat", "Risk | Compliance | Bid", "PDF export builders"],
        edge=TEAL, body_size=6.0)

    band(ax, 1, 4, 98, 27, "TIER 3  |  AI MICROSERVICE  (Render Docker, internal only)")
    box(ax, 3, 7, 29, 19, "Python 3.11 + FastAPI",
        ["Pydantic v2 contracts", "PyMuPDF | python-docx", "Requirement mining"],
        edge=AMBER, body_size=6.0)
    box(ax, 36, 11, 26, 15, "ChromaDB", ["HNSW cosine index", "owner-scoped metadata"],
        edge=AMBER, title_size=7.4, body_size=6.0)
    box(ax, 66, 11, 30, 15, "Groq / OpenAI LLM", ["llama-3.3-70b-versatile", "grounded prompts"],
        edge=AMBER, title_size=7.4, body_size=6.0)

    arrow(ax, (50, 74), (50, 61.5), "HTTPS  |  REST + SSE  |  bearer session token")
    arrow(ax, (50, 38.2), (50, 31.2), "internal HTTPS  |  x-internal-api-key", label_offset=(0, 2.9))

    ax.text(50, 1.8, "Tier 3 accepts traffic only from Tier 2; the browser has no route to it",
            ha="center", va="center", fontsize=5.9, color=RED, style="italic")
    return save(fig, "fig1-architecture.png")


def pipeline():
    fig, ax = _canvas(9.4, 3.3)
    stages = [
        ("Upload", ["Multipart PDF/DOCX", "Magic-byte check", "SHA-256 checksum"]),
        ("Extract", ["PyMuPDF / python-docx", "Page text + counts", "Scanned-page flag"]),
        ("Structure", ["Heading detection", "13 section types", "Table extraction"]),
        ("Mine", ["Requirement clauses", "Mandatory / optional", "Confidence + page"]),
        ("Index", ["1000 / 150 chunks", "MiniLM ONNX vectors", "Chroma metadata"]),
        ("Retrieve", ["Hybrid BM25 + vector", "Top-K = 6", "Page citations"]),
    ]
    width, gap = 14.1, 2.3
    x = 1.9
    for index, (title, lines) in enumerate(stages):
        box(ax, x, 42, width, 33, title, lines, edge=TEAL, title_size=7.6,
            body_size=5.7, spacing=4.4)
        ax.text(x + width / 2, 80.5, f"0{index + 1}", ha="center", va="center",
                fontsize=7.0, color=GREY_LINE, fontweight="bold")
        if index < len(stages) - 1:
            arrow(ax, (x + width + 0.3, 58.5), (x + width + gap - 0.3, 58.5), None,
                  color=NAVY, width=1.0)
        x += width + gap

    ax.text(50, 29, "Every artefact keeps its provenance:  documentId  >  pageNumber  >  sectionType  >  chunkId",
            ha="center", va="center", fontsize=6.6, color=NAVY, fontweight="bold")
    ax.text(50, 21.5, "A failed stage is retryable per document and never destroys the previous extraction version",
            ha="center", va="center", fontsize=6.0, color=SLATE, style="italic")
    ax.add_patch(FancyBboxPatch((1.9, 7), 96.2, 6.6, boxstyle="round,pad=0,rounding_size=1.2",
                                linewidth=0.8, edgecolor=AMBER, facecolor=AMBER_SOFT))
    ax.text(50, 10.3, "Optional OCR branch (Tesseract, OCR_MAX_PAGES = 50) upgrades image-only pages in place",
            ha="center", va="center", fontsize=5.9, color=AMBER, fontweight="bold")
    return save(fig, "fig2-pipeline.png")


def retrieval():
    fig, ax = _canvas(9.4, 3.5, ylim=(18, 94))
    box(ax, 1.5, 62, 21, 15, "Question", ["Streaming chat UI", "owner + tender scope"],
        edge=NAVY, title_size=7.6, body_size=6.0)
    box(ax, 1.5, 41, 21, 15, "Metadata filters", ["owner (mandatory)", "tender | document", "sectionType"],
        edge=NAVY, title_size=7.2, body_size=5.7, spacing=3.2)
    box(ax, 28, 70, 22, 13, "Vector search", ["MiniLM embedding", "HNSW cosine top 4K"],
        edge=TEAL, title_size=7.4, body_size=6.0)
    box(ax, 28, 48, 22, 13, "Lexical search", ["Okapi BM25", "1,500 candidates"],
        edge=TEAL, title_size=7.4, body_size=6.0)
    box(ax, 55, 59, 17, 15, "Fusion", ["normalise + merge", "RAG_MIN_SCORE = 0.05", "Top-K = 6"],
        edge=AMBER, title_size=7.4, body_size=5.6, spacing=3.2)
    box(ax, 77, 59, 21, 15, "Grounded prompt", ["8 history turns", "9,000-char budget", "answer or abstain"],
        edge=AMBER, title_size=7.2, body_size=5.6, spacing=3.2)
    box(ax, 55, 28, 43, 17, "SSE answer stream", ["delta > done > persisted", "Clickable page citations", "confidence + evidence flag"],
        edge=NAVY, title_size=7.6, body_size=6.0, spacing=3.3)
    box(ax, 1.5, 24, 21, 13, "Node API", ["Owner check first", "Persists message"],
        edge=TEAL, title_size=7.4, body_size=6.0)

    arrow(ax, (22.5, 70), (28, 76), None)
    arrow(ax, (22.5, 48.5), (28, 54.5), None)
    arrow(ax, (50, 76), (55, 70), None)
    arrow(ax, (50, 54.5), (55, 62.5), None)
    arrow(ax, (72, 66.5), (77, 66.5), "top 6", label_offset=(0, 2.4), label_size=5.8)
    arrow(ax, (87.5, 59), (80, 45.5), "stream", label_offset=(-3.6, 0.4), label_size=5.8)
    arrow(ax, (55, 33), (22.5, 30.5), "final event", label_offset=(-6.0, 1.6), label_size=5.8)
    ax.text(51, 90, "the engine abstains instead of inventing an answer when evidence is thin",
            ha="center", va="center", fontsize=5.9, color=RED, style="italic")
    return save(fig, "fig3-retrieval.png")


def deployment():
    fig, ax = _canvas(9.4, 4.3, ylim=(2, 88))
    box(ax, 1, 58, 20, 26, "Browser", ["React SPA bundle", "Vercel edge CDN", "HTTPS only"],
        edge=NAVY, title_size=7.6, body_size=6.0, spacing=3.6)
    box(ax, 26.5, 58, 23, 26, "tender-copilot-api", ["Render Docker", "Node 20 alpine", "Health: /api/health"],
        edge=TEAL, title_size=6.8, body_size=6.0, spacing=3.6)
    box(ax, 55, 58, 23, 26, "tender-copilot-ai", ["Render Docker", "Python 3.11 slim", "Health: /health"],
        edge=AMBER, title_size=6.8, body_size=6.0, spacing=3.6)
    box(ax, 83.5, 58, 15.5, 26, "Groq API", ["External", "LLM inference"],
        edge=AMBER, title_size=6.8, body_size=5.9)
    box(ax, 26.5, 20, 23, 24, "MongoDB Atlas", ["M0 shared cluster", "TLS + SRV", "owner indexes"],
        edge=TEAL, title_size=7.2, body_size=6.0, spacing=3.6)
    box(ax, 55, 20, 23, 24, "Persistent volumes", ["/app/chroma_db", "/app/storage", "documents"],
        edge=AMBER, title_size=7.0, body_size=6.0, spacing=3.6)
    box(ax, 1, 25, 20, 16, "Configuration", ["Render env vars", "Vercel build vars", "no secrets in git"],
        edge=SLATE, face="#F1F3F6", title_size=6.8, body_size=5.7, spacing=3.2)

    arrow(ax, (21, 71), (26.5, 71), "REST + SSE", label_offset=(0, 2.3), label_size=5.7)
    arrow(ax, (49.5, 71), (55, 71), "x-internal-api-key", label_offset=(0, 2.6), label_size=5.2)
    arrow(ax, (78, 71), (83.5, 71), "HTTPS", label_offset=(0, 2.3), label_size=5.7)
    arrow(ax, (38, 58), (38, 44), "mongoose", label_offset=(5.4, 0), label_size=5.8)
    arrow(ax, (66.5, 58), (66.5, 44), "write / read", label_offset=(5.6, 0), label_size=5.8)
    arrow(ax, (21, 33), (26.5, 33), None, color=GREY_LINE, dashed=True, width=1.0)

    ax.text(50, 12, "Two independent Docker services on Render  +  static frontend on Vercel  +  managed Atlas cluster",
            ha="center", va="center", fontsize=6.3, color=NAVY, fontweight="bold")
    ax.text(50, 6, "Scales vertically by instance size; horizontally once rate-limit and vector state move out of process",
            ha="center", va="center", fontsize=5.8, color=SLATE, style="italic")
    return save(fig, "fig4-deployment.png")


def risk_model():
    categories = [
        ("Legal and Contractual", 0.20),
        ("Financial", 0.18),
        ("Compliance and Eligibility", 0.14),
        ("Technical", 0.12),
        ("Timeline and Operational", 0.12),
        ("Penalty and Liability", 0.12),
        ("Documentation", 0.12),
    ]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.4, 3.2), dpi=220,
                                   gridspec_kw={"width_ratios": [1.28, 1]})
    fig.patch.set_facecolor(PAPER)

    labels = [c[0] for c in categories][::-1]
    weights = [c[1] for c in categories][::-1]
    ax1.barh(labels, weights, color=TEAL, height=0.5)
    for index, value in enumerate(weights):
        ax1.text(value + 0.004, index, f"{value:.2f}", va="center", fontsize=6.6, color=NAVY)
    ax1.set_xlim(0, 0.245)
    ax1.set_title("Category weight in the overall score", fontsize=7.8, color=NAVY,
                  fontweight="bold", loc="left", pad=10)
    ax1.tick_params(labelsize=6.4, colors=SLATE, length=0)
    for spine in ax1.spines.values():
        spine.set_visible(False)
    ax1.set_xticks([])

    bands = [(0, 21, "#E6F0E9"), (21, 20, "#F2EFD8"), (41, 20, "#FBE7CF"),
             (61, 20, "#F6D4CC"), (81, 19, "#E9BDBD")]
    for left, width, color in bands:
        ax2.barh([0], [width], left=[left], color=color, height=0.4, edgecolor=PAPER)
    for name, centre in zip(["Low", "Moderate", "Medium", "High", "Critical"],
                            [10.5, 31, 51, 71, 90.5]):
        ax2.text(centre, 0, name, ha="center", va="center", fontsize=6.3, color=NAVY,
                 fontweight="bold")
    for value in [0, 21, 41, 61, 81, 100]:
        ax2.axvline(value, color=GREY_LINE, linewidth=0.5, alpha=0.5)
        ax2.text(value, -0.33, str(value), ha="center", va="center", fontsize=5.8,
                 color=SLATE)
    ax2.set_xlim(0, 100)
    ax2.set_ylim(-0.45, 0.45)
    ax2.set_yticks([])
    ax2.set_xticks([])
    ax2.set_title("Overall classification bands", fontsize=7.8, color=NAVY,
                  fontweight="bold", loc="left", pad=10)
    for spine in ax2.spines.values():
        spine.set_visible(False)

    fig.tight_layout(pad=1.2)
    return save(fig, "fig5-risk-model.png")


def data_model():
    fig, ax = _canvas(9.4, 4.6, ylim=(6, 96))

    # Column 1 - tenancy spine
    box(ax, 1.5, 76, 21, 13, "User",
        ["email (unique)", "scrypt passwordHash", "role | status"],
        edge=NAVY, title_size=7.6, body_size=5.8, spacing=3.1)
    box(ax, 1.5, 51, 21, 13, "Tender",
        ["owner | status", "deadline | value", "documentsTotal"],
        edge=TEAL, title_size=7.6, body_size=5.8, spacing=3.1)
    box(ax, 1.5, 26, 21, 13, "Document",
        ["scope | checksum", "processing | indexing", "tenderId | profileId"],
        edge=TEAL, title_size=7.6, body_size=5.8, spacing=3.1)

    # Column 2 - extracted document intelligence
    ax.text(35, 92.5, "EXTRACTED INTELLIGENCE", ha="center", va="center",
            fontsize=5.9, color=TEAL, fontweight="bold")
    box(ax, 25, 76, 20, 13, "DocumentPage",
        ["pageNumber | text", "extractionVersion", "isScanned | ocrApplied"],
        edge=TEAL, title_size=6.6, body_size=5.6, spacing=3.1)
    box(ax, 25, 51, 20, 13, "DocumentSection",
        ["type | startPage", "endPage | confidence"],
        edge=TEAL, title_size=6.6, body_size=5.8, spacing=3.2)
    box(ax, 25, 26, 20, 13, "Requirement",
        ["category | mandatory", "sourcePage | confidence"],
        edge=TEAL, title_size=6.6, body_size=5.8, spacing=3.2)

    # Column 3 - conversational and bid artefacts
    ax.text(58, 92.5, "CONVERSATION & KNOWLEDGE", ha="center", va="center",
            fontsize=5.9, color=AMBER, fontweight="bold")
    box(ax, 48, 76, 20, 13, "Conversation",
        ["tenderId | scope", "messageCount"],
        edge=AMBER, title_size=7.0, body_size=5.8, spacing=3.3)
    box(ax, 48, 51, 20, 13, "Message",
        ["role | content", "citations[]"],
        edge=AMBER, title_size=7.2, body_size=5.8, spacing=3.3)
    box(ax, 48, 26, 20, 13, "CompanyProfile",
        ["identity | finance", "capability documents"],
        edge=AMBER, title_size=6.6, body_size=5.8, spacing=3.3)

    # Column 4 - versioned assessments
    ax.text(86.3, 92.5, "VERSIONED OUTPUTS", ha="center", va="center",
            fontsize=5.9, color=RED, fontweight="bold")
    box(ax, 74, 76, 24.5, 13, "RiskAssessment  >  TenderRisk",
        ["version | overall score", "7 categories | severity"],
        edge=RED, title_size=6.4, body_size=5.8, spacing=3.3)
    box(ax, 74, 51, 24.5, 13, "ComplianceAssessment\n> ComplianceRequirement",
        ["matrix | readiness", "weighted scoring"],
        edge=RED, title_size=5.9, body_size=5.6, spacing=3.0)
    box(ax, 74, 26, 24.5, 13, "BidGeneration > BidSection\n> BidVersion",
        ["16 sections | review", "readiness | exports"],
        edge=RED, title_size=5.9, body_size=5.6, spacing=3.0)

    # relationships that genuinely exist in the schema
    arrow(ax, (12, 76), (12, 64), "1:N", label_offset=(3.2, 0), color=GREY_LINE, label_size=5.6)
    arrow(ax, (12, 51), (12, 39), "1:N", label_offset=(3.2, 0), color=GREY_LINE, label_size=5.6)
    arrow(ax, (22.5, 84), (25, 84), None, color=GREY_LINE, width=1.0)
    arrow(ax, (22.5, 55), (25, 55), None, color=GREY_LINE, width=1.0)
    arrow(ax, (22.5, 30), (25, 30), None, color=GREY_LINE, width=1.0)
    arrow(ax, (58, 76), (58, 64), "1:N", label_offset=(3.2, 0), color=GREY_LINE, label_size=5.6)

    ax.text(50, 15.5, "Every assessment, conversation and bid document is keyed by { owner, tenderId } - the same pair that guards ChromaDB retrieval",
            ha="center", va="center", fontsize=5.9, color=NAVY, fontweight="bold")
    ax.text(50, 9.5, "23 Mongoose models in total; page text and message bodies are stored in their own collections to stay clear of the 16 MB BSON ceiling",
            ha="center", va="center", fontsize=5.6, color=SLATE, style="italic")
    return save(fig, "fig6-data-model.png")


def build_all():
    return [architecture(), pipeline(), retrieval(), deployment(), risk_model(), data_model()]


if __name__ == "__main__":
    for path in build_all():
        print(path)
