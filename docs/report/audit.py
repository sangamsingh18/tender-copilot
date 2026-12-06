"""Fill audit: reports how much of each PDF page is used."""
import sys
import pymupdf

path = sys.argv[1] if len(sys.argv) > 1 else "docs/AI_Tender_Copilot_Project_Documentation.pdf"
doc = pymupdf.open(path)
H = doc[0].rect.height
sparse = []
for i, page in enumerate(doc):
    blocks = [b for b in page.get_text("blocks") if b[1] > 60 and b[3] < H - 60]
    if not blocks:
        print(f"{i+1:3d}  EMPTY")
        continue
    bottom = max(b[3] for b in blocks)
    fill = (bottom - 65) / (H - 130)
    if fill < 0.78:
        sparse.append(i + 1)
        print(f"{i+1:3d}  fill={fill:.2f}  <-- sparse")
print(f"\npages={len(doc)}  sparse={len(sparse)} -> {sparse}")
