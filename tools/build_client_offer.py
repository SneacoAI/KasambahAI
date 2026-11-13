from pathlib import Path
import re
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, Table, TableStyle

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "output/pdf/KasambahAI-Client-Offer.md"
OUT = ROOT / "output/pdf/KasambahAI-Client-Offer.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont("Segoe", "C:/Windows/Fonts/segoeui.ttf"))
pdfmetrics.registerFont(TTFont("SegoeBold", "C:/Windows/Fonts/segoeuib.ttf"))
pdfmetrics.registerFontFamily("Segoe", normal="Segoe", bold="SegoeBold")

W, H = A4
M = 44
CW = W - 2*M
INK = HexColor("#322A2B")
BURGUNDY = HexColor("#792E40")
MUTED = HexColor("#6D6264")
CREAM = HexColor("#FBF7F2")
PALE = HexColor("#F3E5E7")
LINE = HexColor("#E3DAD6")
WHITE = HexColor("#FFFFFF")
TOTAL_PAGES = 3

styles = {
    "title": ParagraphStyle("title", fontName="SegoeBold", fontSize=24, leading=29, textColor=INK, spaceAfter=12, keepWithNext=True),
    "section": ParagraphStyle("section", fontName="SegoeBold", fontSize=12.3, leading=16, textColor=BURGUNDY, spaceBefore=12, spaceAfter=6, keepWithNext=True),
    "body": ParagraphStyle("body", fontName="Segoe", fontSize=10.2, leading=14.2, textColor=INK, spaceAfter=7),
    "bullet": ParagraphStyle("bullet", fontName="Segoe", fontSize=10.2, leading=14.2, textColor=INK, leftIndent=12, firstLineIndent=0, bulletIndent=0, spaceAfter=4),
    "small": ParagraphStyle("small", fontName="Segoe", fontSize=9, leading=12, textColor=MUTED, spaceAfter=7),
}

def markup(s):
    s = escape(s)
    return re.sub(r"\*\*(.*?)\*\*", r"<b>\1</b>", s)

def header_footer(c, doc):
    c.saveState()
    c.setFillColor(CREAM)
    c.rect(0, H-74, W, 74, fill=1, stroke=0)
    c.setFillColor(BURGUNDY)
    c.roundRect(M, H-55, 25, 25, 7, fill=1, stroke=0)
    c.setFillColor(WHITE)
    c.setFont("SegoeBold", 15)
    c.drawCentredString(M+12.5, H-49, "K")
    c.setFillColor(INK)
    c.setFont("SegoeBold", 16)
    c.drawString(M+35, H-48, "KasambahAI")
    c.setFillColor(MUTED)
    c.setFont("Segoe", 8.3)
    c.drawRightString(W-M, H-44, "HOUSEHOLD SYSTEM | CLIENT OFFER")
    c.setStrokeColor(LINE)
    c.setLineWidth(.7)
    c.line(M, 43, W-M, 43)
    c.setFont("Segoe", 8)
    c.drawString(M, 27, "REVISED OFFER | 10 OCTOBER 2026")
    c.drawRightString(W-M, 27, f"{doc.page} / {TOTAL_PAGES}")
    c.restoreState()

def price_card():
    label = ParagraphStyle("price_label", fontName="SegoeBold", fontSize=8.3, leading=12, textColor=WHITE)
    note = ParagraphStyle("price_note", fontName="Segoe", fontSize=10.1, leading=14, textColor=WHITE)
    price = ParagraphStyle("price", fontName="SegoeBold", fontSize=28, leading=34, alignment=2, textColor=WHITE)
    left = [Paragraph("ONE-TIME DEVELOPMENT FEE", label), Spacer(1,5),
            Paragraph("All basic features in this revised offer.<br/>One household, owner and helper accounts.", note)]
    t = Table([[left, Paragraph("₱5,000", price)]], colWidths=[CW-155,155])
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,-1),BURGUNDY),
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"),
        ("LEFTPADDING",(0,0),(-1,-1),15),("RIGHTPADDING",(0,0),(-1,-1),15),
        ("TOPPADDING",(0,0),(-1,-1),13),("BOTTOMPADDING",(0,0),(-1,-1),13),
    ]))
    return t

story = []
buffer = []
def flush():
    if buffer:
        text = " ".join(buffer)
        style = styles["small"] if text.startswith("Project offer for discussion.") else styles["body"]
        story.append(Paragraph(markup(text), style))
        buffer.clear()

for line in SOURCE.read_text(encoding="utf-8-sig").splitlines():
    if not line.strip():
        flush()
    elif line == "<!-- pagebreak -->":
        flush(); story.append(PageBreak())
    elif line == "<!-- price -->":
        flush(); story.extend([Spacer(1,3), price_card(), Spacer(1,5)])
    elif line.startswith("# "):
        flush(); story.append(Paragraph(markup(line[2:]), styles["title"]))
    elif line.startswith("## "):
        flush(); story.append(Paragraph(markup(line[3:]), styles["section"]))
    elif line.startswith("- "):
        flush(); story.append(Paragraph(markup(line[2:]), styles["bullet"], bulletText="-"))
    else:
        buffer.append(line)
flush()

doc = BaseDocTemplate(str(OUT), pagesize=A4,
    title="KasambahAI | Revised Household System Offer | PHP 5,000",
    author="KasambahAI", subject="Client reference scope: chores, expenses, pantry, kids and helper accounts")
frame = Frame(M, 58, CW, H-147, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates(PageTemplate(id="offer", frames=frame, onPage=header_footer))
doc.build(story)

from pypdf import PdfReader
reader = PdfReader(OUT)
assert len(reader.pages) == TOTAL_PAGES, f"Expected {TOTAL_PAGES} pages, got {len(reader.pages)}"
assert reader.get_fields() is None
text = "\n".join(p.extract_text() for p in reader.pages)
for required in ["5,000", "Needs Review", "Paid", "Shopping", "Medicine", "No signature required"]:
    assert required in text, f"Missing content: {required}"
print(OUT)
print(f"Verified {len(reader.pages)} pages; content checks passed; no form fields.")
