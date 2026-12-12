from __future__ import annotations

from datetime import datetime, timedelta, timezone
from io import BytesIO
import re
from typing import Any, Dict, List, Optional
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# Unified Pothik 60-30-10 Himalayan Editorial Palette
PINE_SLATE = colors.HexColor("#132625")
PINE_MID = colors.HexColor("#1C3836")
MOSS_MUTED = colors.HexColor("#3B5250")
IVORY_CANVAS = colors.HexColor("#FBF9F4")
PAPER_TINT = colors.HexColor("#F1ECE1")
FOREST_GREEN = colors.HexColor("#1B5E3F")
MUGA_GOLD = colors.HexColor("#C97A1B")
VERMILION = colors.HexColor("#B83227")
BORDER_SOFT = colors.HexColor("#D8D2C5")
WHITE = colors.white

IST_TZ = timezone(timedelta(hours=5, minutes=30))

DESTINATION_QUOTES = {
    "darjeeling": "May the first-flush mist lift early and every mountain bend open to Kanchenjunga.",
    "kurseong": "Where pine ridges meet quiet tea gardens, let the unhurried hills reset your pace.",
    "mirik": "Walk beside cedar-fringed waters and carry the calm of the orange orchards home.",
    "kalimpong": "Breathe in the Deolo ridge air; the finest trails are always taken without hurry.",
    "gangtok": "Walk gently beneath the prayer flags; the quietest mountain ridge holds the clearest dawn.",
    "pelling": "Stand early before the western snows, where morning light turns stone peaks to gold.",
    "lachung": "High valleys reward patient travelers with glacier streams and crisp Himalayan skies.",
    "lachen": "High valleys reward patient travelers with glacier streams and crisp Himalayan skies.",
    "zuluk": "Every silk-route bend climbs higher into stillness; enjoy each turn as much as the summit.",
    "lataguri": "Let the sal canopy slow your clock and the Teesta breeze carry the city far behind.",
    "dooars": "Let the sal canopy slow your clock and the river mist carry the city far behind.",
    "lava": "In cloud-wrapped pine woods, every warm cup of hill tea feels like a small celebration.",
    "pedong": "Old ridge trails and quiet monasteries remind every wayfarer to travel with wonder.",
}
DEFAULT_QUOTE = "Travel light, start with the morning mist, and let the Eastern Himalayas set your pace."


def _pdf_safe(value: Any) -> str:
    if value is None:
        return ""
    text = str(value)
    replacements = {
        "\u20b9": "INR ",
        "\u00b7": " | ",
        "\u2022": " - ",
        "\u2014": " - ",
        "\u2013": " - ",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2026": "...",
        "\u2192": "->",
        "\u00a0": " ",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    text = text.encode("latin-1", "ignore").decode("latin-1")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _p(text: Any) -> str:
    return xml_escape(_pdf_safe(text))


def _fmt_money(amount_inr: Any, display_currency: str = "INR", display_rate: float = 1.0) -> str:
    try:
        val = int(round(float(amount_inr)))
    except (TypeError, ValueError):
        return "INR 0"
    base = f"INR {val:,}"
    curr = _pdf_safe(display_currency).upper() or "INR"
    try:
        rate = float(display_rate or 1.0)
    except (TypeError, ValueError):
        rate = 1.0
    if curr != "INR" and rate > 0:
        conv = int(round(val * rate))
        return f"{base} (~{curr} {conv:,})"
    return base


def _pick_mood_quote(destination: str) -> str:
    low = _pdf_safe(destination).lower()
    for key, quote in DESTINATION_QUOTES.items():
        if key in low:
            return quote
    return DEFAULT_QUOTE


def _draw_pothik_crest(canvas, cx: float, cy: float, radius: float, ring_color, peak_color, sun_color, stroke_w: float = 1.25) -> None:
    canvas.saveState()
    canvas.setStrokeColor(ring_color)
    canvas.setLineWidth(stroke_w)
    canvas.circle(cx, cy, radius, stroke=1, fill=0)

    # Inner horizon line
    base_y = cy - radius * 0.34
    canvas.setStrokeColor(peak_color)
    canvas.setLineWidth(stroke_w * 0.95)
    p = canvas.beginPath()
    p.moveTo(cx - radius * 0.62, base_y)
    p.lineTo(cx - radius * 0.16, cy + radius * 0.38)
    p.lineTo(cx + radius * 0.12, cy - radius * 0.02)
    p.lineTo(cx + radius * 0.34, cy + radius * 0.24)
    p.lineTo(cx + radius * 0.64, base_y)
    p.close()
    canvas.drawPath(p, stroke=1, fill=0)

    # Subtle snow ridge accent
    canvas.setStrokeColor(sun_color)
    canvas.setLineWidth(stroke_w * 0.85)
    canvas.line(cx - radius * 0.66, base_y - radius * 0.14, cx + radius * 0.66, base_y - radius * 0.14)

    # Rising Himalayan sun dot
    canvas.setFillColor(sun_color)
    canvas.circle(cx + radius * 0.36, cy + radius * 0.44, radius * 0.12, stroke=0, fill=1)
    canvas.restoreState()


class PothikBrandBanner(Flowable):
    def __init__(self, width: float, origin: str, destination: str, days: int, travelers: int, room_code: str, region: str = ""):
        super().__init__()
        self.width = width
        self.height = 34 * mm
        self.origin = _pdf_safe(origin) or "Siliguri"
        self.destination = _pdf_safe(destination) or "Darjeeling"
        self.days = max(1, int(days or 2))
        self.travelers = max(1, int(travelers or 2))
        self.room_code = _pdf_safe(room_code) or "LOCAL-DRAFT"
        self.region = _pdf_safe(region) or "North Bengal & Eastern Himalayas"

    def draw(self):
        c = self.canv
        w = self.width
        h = self.height
        c.saveState()

        # Deep Pine-Slate header card
        c.setFillColor(PINE_SLATE)
        c.setStrokeColor(PINE_SLATE)
        c.roundRect(0, 0, w, h, 4.5 * mm, stroke=0, fill=1)

        # Subtle topographic contour arcs on right edge
        c.setStrokeColor(colors.HexColor("#224441"))
        c.setLineWidth(0.7)
        for offset in (0, 5, 10, 15):
            path = c.beginPath()
            path.moveTo(w - (46 - offset) * mm, 2 * mm)
            path.curveTo(w - (34 - offset) * mm, 13 * mm, w - (18 - offset * 0.5) * mm, 18 * mm, w - 2 * mm, (26 - offset * 0.6) * mm)
            c.drawPath(path, stroke=1, fill=0)

        # Burnished Muga Gold bottom accent rule
        c.setFillColor(MUGA_GOLD)
        c.rect(4 * mm, 0, w - 8 * mm, 1.4 * mm, stroke=0, fill=1)

        # Left vector circular crest logo
        crest_cx = 13.5 * mm
        crest_cy = h * 0.54
        c.setFillColor(PINE_MID)
        c.circle(crest_cx, crest_cy, 8.8 * mm, stroke=0, fill=1)
        _draw_pothik_crest(c, crest_cx, crest_cy, 8.2 * mm, MUGA_GOLD, IVORY_CANVAS, MUGA_GOLD, stroke_w=1.2)

        # Brand wordmark + tagline
        text_x = 26 * mm
        c.setFillColor(IVORY_CANVAS)
        c.setFont("Times-Bold", 23)
        c.drawString(text_x, h - 12.2 * mm, "pothik")
        word_w = c.stringWidth("pothik", "Times-Bold", 23)
        c.setFillColor(MUGA_GOLD)
        c.drawString(text_x + word_w + 0.5, h - 12.2 * mm, ".")

        c.setFillColor(MUGA_GOLD)
        c.setFont("Helvetica-Bold", 7.2)
        c.drawString(text_x, h - 17.4 * mm, "THE WAYFARER'S REGIONAL TRIP PASS")

        c.setFillColor(colors.HexColor("#DFDBD0"))
        c.setFont("Times-Italic", 9.0)
        c.drawString(text_x, h - 23.0 * mm, "Adaptive Hill & Local Travel Companion - North Bengal, Dooars & Sikkim")

        c.setFillColor(colors.HexColor("#A9BCB9"))
        c.setFont("Helvetica", 7.2)
        c.drawString(text_x, h - 28.4 * mm, f"Region: {self.region}")

        # Right-side route pill box
        box_w = 56 * mm
        box_h = 22.5 * mm
        box_x = w - box_w - 5.5 * mm
        box_y = (h - box_h) * 0.52
        c.setFillColor(PINE_MID)
        c.setStrokeColor(MUGA_GOLD)
        c.setLineWidth(0.75)
        c.roundRect(box_x, box_y, box_w, box_h, 2.5 * mm, stroke=1, fill=1)

        c.setFillColor(MUGA_GOLD)
        c.setFont("Helvetica-Bold", 6.8)
        c.drawCentredString(box_x + box_w / 2, box_y + box_h - 5.0 * mm, "EXPEDITION CORRIDOR")

        route_title = f"{self.origin[:14]} -> {self.destination[:14]}"
        c.setFillColor(WHITE)
        c.setFont("Helvetica-Bold", 9.2)
        c.drawCentredString(box_x + box_w / 2, box_y + box_h - 11.2 * mm, route_title)

        meta_line = f"{self.days} {'Day' if self.days == 1 else 'Days'} | {self.travelers} {'Traveler' if self.travelers == 1 else 'Travelers'}"
        c.setFillColor(colors.HexColor("#DFDBD0"))
        c.setFont("Helvetica", 7.6)
        c.drawCentredString(box_x + box_w / 2, box_y + box_h - 16.0 * mm, meta_line)

        c.setFillColor(MUGA_GOLD)
        c.setFont("Courier-Bold", 7.2)
        c.drawCentredString(box_x + box_w / 2, box_y + 2.4 * mm, f"ROOM: {self.room_code[:16]}")

        c.restoreState()


def _make_page_decorator(meta: Dict[str, Any]):
    origin = _pdf_safe(meta.get("origin") or "Siliguri")
    destination = _pdf_safe(meta.get("destination") or "Darjeeling")
    room_code = _pdf_safe(meta.get("room_code") or "LOCAL-DRAFT")
    generated_by = _pdf_safe(meta.get("generated_by") or "Pothik Traveler")
    generated_at = _pdf_safe(meta.get("generated_at") or datetime.now(IST_TZ).strftime("%d %b %Y, %I:%M %p IST"))
    mood_quote = _pdf_safe(meta.get("mood_quote") or _pick_mood_quote(destination))

    def _draw_chrome(canvas, doc, is_first_page: bool):
        page_w, page_h = A4
        canvas.saveState()

        # 1. Soft Ivory Expedition Page Wash & Hairline Frame
        canvas.setFillColor(IVORY_CANVAS)
        canvas.rect(0, 0, page_w, page_h, stroke=0, fill=1)

        margin = 9 * mm
        canvas.setStrokeColor(BORDER_SOFT)
        canvas.setLineWidth(0.65)
        canvas.rect(margin, margin, page_w - 2 * margin, page_h - 2 * margin, stroke=1, fill=0)

        # Tiny Muga Gold corner registration ticks
        canvas.setStrokeColor(MUGA_GOLD)
        canvas.setLineWidth(1.1)
        tick = 4.5 * mm
        for (x0, y0, dx, dy) in [
            (margin, page_h - margin, tick, -tick),
            (page_w - margin, page_h - margin, -tick, -tick),
            (margin, margin, tick, tick),
            (page_w - margin, margin, -tick, tick),
        ]:
            canvas.line(x0, y0, x0 + dx, y0)
            canvas.line(x0, y0, x0, y0 + dy)

        # 2. Diagonal Background Watermark: Pothik Vector Logo Crest + "POTHIK" Text
        canvas.saveState()
        canvas.translate(page_w * 0.5, page_h * 0.52)
        canvas.rotate(30)
        try:
            canvas.setFillAlpha(0.055)
            canvas.setStrokeAlpha(0.08)
            wm_ring = PINE_SLATE
            wm_peak = FOREST_GREEN
            wm_sun = MUGA_GOLD
            wm_text = PINE_SLATE
        except Exception:
            wm_ring = colors.HexColor("#EAE4D8")
            wm_peak = colors.HexColor("#E4E8E3")
            wm_sun = colors.HexColor("#EFE3D1")
            wm_text = colors.HexColor("#E8E3D8")

        _draw_pothik_crest(canvas, 0, 20 * mm, 24 * mm, wm_ring, wm_peak, wm_sun, stroke_w=2.4)
        canvas.setFillColor(wm_text)
        canvas.setFont("Times-Bold", 62)
        canvas.drawCentredString(0, -24 * mm, "POTHIK")
        canvas.setFont("Helvetica-Bold", 11)
        canvas.drawCentredString(0, -34 * mm, "NORTH BENGAL  |  DOOARS  |  SIKKIM")
        canvas.restoreState()

        # 3. Running Compact Header on Continuation Pages (Page 2+)
        if not is_first_page:
            top_y = page_h - 14.5 * mm
            _draw_pothik_crest(canvas, 17.5 * mm, top_y + 1.5 * mm, 3.6 * mm, MUGA_GOLD, PINE_SLATE, MUGA_GOLD, stroke_w=0.9)
            canvas.setFillColor(PINE_SLATE)
            canvas.setFont("Times-Bold", 11.5)
            canvas.drawString(23 * mm, top_y, "pothik.")
            canvas.setFillColor(MOSS_MUTED)
            canvas.setFont("Helvetica", 8)
            canvas.drawRightString(page_w - 15 * mm, top_y + 0.5 * mm, f"Trip Pass: {origin} -> {destination}  |  Room {room_code}")
            canvas.setStrokeColor(MUGA_GOLD)
            canvas.setLineWidth(0.75)
            canvas.line(14 * mm, top_y - 3.2 * mm, page_w - 14 * mm, top_y - 3.2 * mm)

        # 4. Custom Footer on Every Page (Mood Quote + Happy Journey Wish + Generated By & IST)
        footer_top = 25.5 * mm
        canvas.setStrokeColor(MUGA_GOLD)
        canvas.setLineWidth(0.85)
        canvas.line(14 * mm, footer_top, page_w - 14 * mm, footer_top)

        # Mood-freshening quote
        canvas.setFillColor(MOSS_MUTED)
        canvas.setFont("Times-Italic", 8.6)
        canvas.drawCentredString(page_w / 2, footer_top - 4.8 * mm, f'"{mood_quote}"')

        # Warm journey greeting
        canvas.setFillColor(FOREST_GREEN)
        canvas.setFont("Helvetica-Bold", 8.0)
        canvas.drawCentredString(
            page_w / 2,
            footer_top - 9.4 * mm,
            "Shubho Jatra! Wishing you a safe, unhurried, and memorable journey - Team Pothik",
        )

        # Provenance & page number bar
        canvas.setFillColor(MOSS_MUTED)
        canvas.setFont("Courier", 7.1)
        canvas.drawString(14.5 * mm, 11.8 * mm, f"Generated by: {generated_by} | {generated_at}")
        canvas.drawRightString(page_w - 14.5 * mm, 11.8 * mm, f"Room: {room_code} | Page {doc.page}")

        canvas.restoreState()

    return (
        lambda canvas, doc: _draw_chrome(canvas, doc, True),
        lambda canvas, doc: _draw_chrome(canvas, doc, False),
    )


def _section_heading(title: str, subtitle: str, styles: Dict[str, ParagraphStyle], width: float) -> Table:
    left_p = Paragraph(f"<b>{_p(title)}</b>", styles["section_title"])
    right_p = Paragraph(_p(subtitle), styles["section_sub"]) if subtitle else Paragraph("", styles["section_sub"])
    tbl = Table([[left_p, right_p]], colWidths=[width * 0.62, width * 0.38])
    tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("LINEBELOW", (0, 0), (-1, 0), 0.9, MUGA_GOLD),
            ]
        )
    )
    return tbl


def build_trip_pass_pdf(payload: Dict[str, Any]) -> bytes:
    origin = _pdf_safe(payload.get("origin") or "Siliguri")
    destination = _pdf_safe(payload.get("destination") or "Darjeeling")
    region = _pdf_safe(payload.get("region") or "North Bengal & Eastern Himalayas")
    days = max(1, int(payload.get("days") or 3))
    travelers = max(1, int(payload.get("travelers") or 2))
    members = [_pdf_safe(m) for m in (payload.get("members") or []) if _pdf_safe(m)]
    if not members:
        members = [f"Traveler {i + 1}" for i in range(travelers)]
    room_code = _pdf_safe(payload.get("room_code") or "LOCAL-DRAFT")

    generated_by = _pdf_safe(payload.get("generated_by") or members[0] or "Pothik Traveler")
    generated_at = datetime.now(IST_TZ).strftime("%d %b %Y, %I:%M %p IST")

    display_currency = _pdf_safe(payload.get("display_currency") or "INR").upper()
    display_rate = float(payload.get("display_rate") or 1.0)

    route_name = _pdf_safe(payload.get("route_name") or f"{origin} to {destination} Hill Corridor")
    route_km = payload.get("route_distance_km")
    route_min = payload.get("route_duration_min")
    route_risk = _pdf_safe(payload.get("route_risk") or "Moderate")
    enroute_stops = [_pdf_safe(s) for s in (payload.get("enroute_stops") or []) if _pdf_safe(s)]

    budget_summary = payload.get("budget_summary") or {}
    total_inr = budget_summary.get("total_inr") or payload.get("estimated_total_inr") or 0
    per_person_inr = budget_summary.get("per_person_inr") or (int(round(total_inr / travelers)) if total_inr else 0)
    tier_label = _pdf_safe(
        budget_summary.get("tier_label")
        or payload.get("matched_tier_label")
        or "Smart Comfort"
    )
    vehicle_rec = _pdf_safe(
        budget_summary.get("vehicle_recommendation")
        or payload.get("vehicle_recommendation")
        or "Regional Hill Cab / Shared Sumo"
    )
    stay_style = _pdf_safe(
        budget_summary.get("stay_style")
        or payload.get("stay_style")
        or "Verified Local Homestay / Hotel"
    )
    rooms_needed = int(budget_summary.get("rooms_needed") or max(1, (travelers + 1) // 2))
    budget_cap_pp = payload.get("budget_cap_per_person_inr") or budget_summary.get("budget_cap_per_person_inr")
    breakdown = budget_summary.get("breakdown") or {}

    days_plan = payload.get("days_plan") or []
    stays = payload.get("stays") or []
    replan_summary = payload.get("replan_summary") or None
    meetup_summary = payload.get("meetup_summary") or None
    packing_items = [_pdf_safe(x) for x in (payload.get("packing_items") or []) if _pdf_safe(x)]
    expenses_total_inr = payload.get("expenses_total_inr")
    settlements = [_pdf_safe(s) for s in (payload.get("settlements") or []) if _pdf_safe(s)]

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=20 * mm,
        bottomMargin=29 * mm,
        title=f"Pothik Trip Pass - {destination}",
        author=f"Pothik ({generated_by})",
    )
    usable_w = A4[0] - doc.leftMargin - doc.rightMargin

    base = getSampleStyleSheet()
    styles: Dict[str, ParagraphStyle] = {
        "section_title": ParagraphStyle(
            "PothikSectionTitle",
            parent=base["Heading2"],
            fontName="Times-Bold",
            fontSize=12.5,
            leading=15,
            textColor=PINE_SLATE,
        ),
        "section_sub": ParagraphStyle(
            "PothikSectionSub",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=7.8,
            leading=10,
            textColor=MOSS_MUTED,
            alignment=TA_RIGHT,
        ),
        "body": ParagraphStyle(
            "PothikBody",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.8,
            leading=12.5,
            textColor=PINE_SLATE,
        ),
        "muted": ParagraphStyle(
            "PothikMuted",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.0,
            leading=11,
            textColor=MOSS_MUTED,
        ),
        "label": ParagraphStyle(
            "PothikLabel",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7.4,
            leading=10,
            textColor=MOSS_MUTED,
        ),
        "kpi_val": ParagraphStyle(
            "PothikKpiVal",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=PINE_SLATE,
        ),
        "kpi_gold": ParagraphStyle(
            "PothikKpiGold",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=FOREST_GREEN,
        ),
        "day_title": ParagraphStyle(
            "PothikDayTitle",
            parent=base["Normal"],
            fontName="Times-Bold",
            fontSize=10.5,
            leading=13,
            textColor=PINE_SLATE,
        ),
        "table_head": ParagraphStyle(
            "PothikTableHead",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.0,
            leading=10.5,
            textColor=IVORY_CANVAS,
        ),
        "right_mono": ParagraphStyle(
            "PothikRightMono",
            parent=base["Normal"],
            fontName="Courier-Bold",
            fontSize=8.4,
            leading=11,
            textColor=PINE_SLATE,
            alignment=TA_RIGHT,
        ),
    }

    story: List[Any] = []

    # 1. Top Brand Header (Logo + Text + Tagline)
    story.append(
        PothikBrandBanner(
            width=usable_w,
            origin=origin,
            destination=destination,
            days=days,
            travelers=travelers,
            room_code=room_code,
            region=region,
        )
    )
    story.append(Spacer(1, 5 * mm))

    # 2. Traveler Details Section
    story.append(_section_heading("Traveler Details", f"Pass Issued {generated_at}", styles, usable_w))
    story.append(Spacer(1, 2.5 * mm))

    roster_text = ", ".join(members[:10]) + (f" (+{len(members) - 10} more)" if len(members) > 10 else "")
    cap_display = (
        f"{_fmt_money(budget_cap_pp, display_currency, display_rate)} / person"
        if budget_cap_pp
        else "Standard regional estimate"
    )
    traveler_rows = [
        [
            Paragraph("<b>PRIMARY PLANNER</b>", styles["label"]),
            Paragraph(_p(generated_by), styles["body"]),
            Paragraph("<b>GROUP SIZE &amp; ROOMS</b>", styles["label"]),
            Paragraph(_p(f"{travelers} Travelers | {rooms_needed} Double {'Room' if rooms_needed == 1 else 'Rooms'}"), styles["body"]),
        ],
        [
            Paragraph("<b>TRAVELER ROSTER</b>", styles["label"]),
            Paragraph(_p(roster_text), styles["body"]),
            Paragraph("<b>TRIP ROOM CODE</b>", styles["label"]),
            Paragraph(f"<b>{_p(room_code)}</b>", styles["body"]),
        ],
        [
            Paragraph("<b>JOURNEY ROUTE</b>", styles["label"]),
            Paragraph(_p(f"{origin} to {destination} ({days} Days / {max(0, days - 1)} Nights)"), styles["body"]),
            Paragraph("<b>BUDGET CAP &amp; TIER</b>", styles["label"]),
            Paragraph(_p(f"{tier_label} ({cap_display})"), styles["body"]),
        ],
    ]
    traveler_tbl = Table(traveler_rows, colWidths=[usable_w * 0.19, usable_w * 0.34, usable_w * 0.19, usable_w * 0.28])
    traveler_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PAPER_TINT),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER_SOFT),
                ("INNERGRID", (0, 0), (-1, -1), 0.45, BORDER_SOFT),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(traveler_tbl)
    story.append(Spacer(1, 5 * mm))

    # 3. Travel Summary Section
    story.append(_section_heading("Travel Summary", "Synced Corridor, Transit & Cost Overview", styles, usable_w))
    story.append(Spacer(1, 2.5 * mm))

    dist_str = f"{round(float(route_km), 1)} km" if route_km else "Regional Hill Route"
    dur_str = (
        f"~{int(route_min) // 60}h {int(route_min) % 60}m"
        if route_min and int(route_min) >= 60
        else (f"~{int(route_min)} min" if route_min else "Variable hill timing")
    )

    kpi_cells = [
        [
            Paragraph("<b>ROAD DISTANCE</b><br/>", styles["label"]),
            Paragraph("<b>EST. DRIVE &amp; RISK</b><br/>", styles["label"]),
            Paragraph("<b>EST. PER PERSON</b><br/>", styles["label"]),
            Paragraph("<b>GROUP TRIP TOTAL</b><br/>", styles["label"]),
        ],
        [
            Paragraph(_p(dist_str), styles["kpi_val"]),
            Paragraph(_p(f"{dur_str} ({route_risk})"), styles["kpi_val"]),
            Paragraph(_p(_fmt_money(per_person_inr, display_currency, display_rate)), styles["kpi_gold"]),
            Paragraph(_p(_fmt_money(total_inr, display_currency, display_rate)), styles["kpi_gold"]),
        ],
    ]
    kpi_tbl = Table(kpi_cells, colWidths=[usable_w * 0.22, usable_w * 0.26, usable_w * 0.26, usable_w * 0.26])
    kpi_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.85, PINE_SLATE),
                ("LINEBEFORE", (1, 0), (-1, -1), 0.5, BORDER_SOFT),
                ("TOPPADDING", (0, 0), (-1, 0), 5),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 1),
                ("TOPPADDING", (0, 1), (-1, 1), 1),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(kpi_tbl)
    story.append(Spacer(1, 2.5 * mm))

    summary_lines = [
        f"<b>Active Corridor:</b> {_p(route_name)}",
        f"<b>Transit &amp; Stay Plan:</b> {_p(vehicle_rec)} | {_p(stay_style)}",
    ]
    if enroute_stops:
        summary_lines.append(f"<b>En-Route Stoppages:</b> {_p(', '.join(enroute_stops[:6]))}")
    for line in summary_lines:
        story.append(Paragraph(line, styles["body"]))
        story.append(Spacer(1, 1.2 * mm))

    # Optional Mid-Trip Re-Planner Banner
    if isinstance(replan_summary, dict) and (replan_summary.get("summary") or replan_summary.get("applied_changes")):
        story.append(Spacer(1, 2.5 * mm))
        trig = _pdf_safe(replan_summary.get("disruption") or "Mid-Trip Adaptation")
        r_sum = _pdf_safe(replan_summary.get("summary") or "")
        changes = [_pdf_safe(ch) for ch in (replan_summary.get("applied_changes") or []) if _pdf_safe(ch)]
        custom_note = _pdf_safe(replan_summary.get("custom_note_applied") or "")

        replan_body_parts = [f"<b>ADAPTED PLAN ACTIVE - {_p(trig.upper())}</b>"]
        if r_sum:
            replan_body_parts.append(_p(r_sum))
        if changes:
            replan_body_parts.append("<b>Adjustments Applied:</b> " + _p("; ".join(changes[:5])))
        if custom_note:
            replan_body_parts.append(f"<b>Traveler Request:</b> {_p(custom_note)}")

        replan_box = Table([[Paragraph("<br/>".join(replan_body_parts), styles["body"])]], colWidths=[usable_w])
        replan_box.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F4EDE0")),
                    ("BOX", (0, 0), (-1, -1), 0.75, MUGA_GOLD),
                    ("LINEBEFORE", (0, 0), (0, -1), 3.0, MUGA_GOLD),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(replan_box)

    # 4. Day-by-Day Trail Itinerary
    if days_plan:
        story.append(Spacer(1, 4.5 * mm))
        story.append(_section_heading("Day-by-Day Trail Itinerary", f"{len(days_plan)} Scheduled Days", styles, usable_w))
        story.append(Spacer(1, 2.5 * mm))

        for idx, day_obj in enumerate(days_plan[:10]):
            if not isinstance(day_obj, dict):
                continue
            d_num = day_obj.get("day") or (idx + 1)
            d_title = _pdf_safe(day_obj.get("title") or f"{destination} Exploration")
            rush = _pdf_safe(day_obj.get("rush_level") or "")
            adapted_tag = " [ADAPTED]" if day_obj.get("adapted") else ""
            raw_acts = day_obj.get("activities") or day_obj.get("stops") or day_obj.get("slots") or []
            act_lines = []
            for act in raw_acts:
                if isinstance(act, dict):
                    t_slot = _pdf_safe(act.get("time") or act.get("slot") or "")
                    a_name = _pdf_safe(act.get("title") or act.get("name") or act.get("activity") or "")
                    a_note = _pdf_safe(act.get("note") or act.get("tip") or "")
                    seg = f"{t_slot + ': ' if t_slot else ''}{a_name}{' - ' + a_note if a_note else ''}"
                    if seg.strip():
                        act_lines.append(f"- {_p(seg)}")
                elif _pdf_safe(act):
                    act_lines.append(f"- {_p(act)}")
            advisory = _pdf_safe(day_obj.get("advisory") or day_obj.get("note") or "")
            if advisory:
                act_lines.append(f"<i>Local note: {_p(advisory)}</i>")

            header_txt = f"Day {d_num}: {d_title}{adapted_tag}" + (f"  ({rush} Crowd)" if rush else "")
            day_block = Table(
                [
                    [Paragraph(_p(header_txt), styles["day_title"])],
                    [Paragraph("<br/>".join(act_lines) if act_lines else "Flexible hill exploration &amp; local tea stops.", styles["body"])],
                ],
                colWidths=[usable_w],
            )
            day_block.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), PAPER_TINT),
                        ("BACKGROUND", (0, 1), (-1, 1), WHITE),
                        ("BOX", (0, 0), (-1, -1), 0.65, BORDER_SOFT),
                        ("LINEBELOW", (0, 0), (-1, 0), 0.5, BORDER_SOFT),
                        ("LEFTPADDING", (0, 0), (-1, -1), 7),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                    ]
                )
            )
            story.append(KeepTogether([day_block, Spacer(1, 2.2 * mm)]))

    # 5. Budget & Group Split Ledger
    story.append(Spacer(1, 3.5 * mm))
    story.append(_section_heading("Budget & Group Split Ledger", f"Display Currency: {display_currency}", styles, usable_w))
    story.append(Spacer(1, 2.5 * mm))

    ledger_rows = [
        [
            Paragraph("CATEGORY", styles["table_head"]),
            Paragraph("PLANNING BASIS", styles["table_head"]),
            Paragraph("ESTIMATE", styles["table_head"]),
        ]
    ]
    cat_specs = [
        ("Transport &amp; Transfers", vehicle_rec, breakdown.get("transport")),
        ("Accommodation", f"{stay_style} ({rooms_needed} rooms x {max(0, days - 1)} nights)", breakdown.get("stay")),
        ("Food &amp; Hill Tea", f"{travelers} travelers x {days} days", breakdown.get("food")),
        ("Sightseeing &amp; Permits", "Local entries, viewpoints &amp; regional permits", breakdown.get("activities")),
        ("Safety &amp; Weather Buffer", "Contingency for hill weather &amp; delays", breakdown.get("buffer")),
    ]
    has_breakdown = any(val is not None for _, _, val in cat_specs)
    if has_breakdown:
        for cat_name, basis, val in cat_specs:
            if val is None:
                continue
            ledger_rows.append(
                [
                    Paragraph(cat_name, styles["body"]),
                    Paragraph(_p(basis), styles["muted"]),
                    Paragraph(_p(_fmt_money(val, display_currency, display_rate)), styles["right_mono"]),
                ]
            )
    ledger_rows.append(
        [
            Paragraph("<b>TOTAL GROUP ESTIMATE</b>", styles["body"]),
            Paragraph(f"<b>Per Person: {_p(_fmt_money(per_person_inr, display_currency, display_rate))}</b>", styles["body"]),
            Paragraph(f"<b>{_p(_fmt_money(total_inr, display_currency, display_rate))}</b>", styles["right_mono"]),
        ]
    )

    ledger_tbl = Table(ledger_rows, colWidths=[usable_w * 0.28, usable_w * 0.44, usable_w * 0.28])
    ledger_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PINE_SLATE),
                ("BACKGROUND", (0, 1), (-1, -2), WHITE),
                ("BACKGROUND", (0, -1), (-1, -1), PAPER_TINT),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER_SOFT),
                ("INNERGRID", (0, 1), (-1, -1), 0.45, BORDER_SOFT),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    story.append(KeepTogether([ledger_tbl]))

    if expenses_total_inr or settlements:
        story.append(Spacer(1, 2 * mm))
        if expenses_total_inr:
            story.append(Paragraph(f"<b>Logged Group Expenses:</b> {_p(_fmt_money(expenses_total_inr, display_currency, display_rate))}", styles["body"]))
        if settlements:
            story.append(Paragraph(f"<b>Active Settlements:</b> {_p(' | '.join(settlements[:6]))}", styles["muted"]))

    # 6. Stays & Fair Meet-Up Point (Optional)
    if stays or (isinstance(meetup_summary, dict) and meetup_summary.get("name")):
        story.append(Spacer(1, 4.5 * mm))
        story.append(_section_heading("Local Stays & Group Rally Point", destination, styles, usable_w))
        story.append(Spacer(1, 2 * mm))
        if isinstance(meetup_summary, dict) and meetup_summary.get("name"):
            m_name = _pdf_safe(meetup_summary.get("name"))
            m_area = _pdf_safe(meetup_summary.get("area") or "")
            m_avg = meetup_summary.get("avg_eta_min")
            m_spread = meetup_summary.get("eta_spread_min")
            story.append(
                Paragraph(
                    f"<b>Fair Meet-Up Hub:</b> {_p(m_name)}"
                    + (f" ({_p(m_area)})" if m_area else "")
                    + (f" - Avg {m_avg} min | Spread {m_spread} min" if m_avg is not None else ""),
                    styles["body"],
                )
            )
            story.append(Spacer(1, 1.5 * mm))

        for st in stays[:4]:
            if not isinstance(st, dict):
                continue
            s_name = _pdf_safe(st.get("name") or "Local Homestay")
            s_loc = _pdf_safe(st.get("locality") or st.get("type") or destination)
            s_rate = st.get("nightly_inr") or st.get("price_per_night_inr") or st.get("rate_inr")
            rate_txt = f" - {_fmt_money(s_rate, display_currency, display_rate)}/night" if s_rate else ""
            story.append(Paragraph(f"- <b>{_p(s_name)}</b> ({_p(s_loc)}){_p(rate_txt)}", styles["body"]))

    # 7. Packing Checklist & Regional Emergency Helplines (Side-by-Side Compact Panel)
    story.append(Spacer(1, 4.5 * mm))
    story.append(_section_heading("Packing Checklist & Hill Helplines", "Offline Ready Reference", styles, usable_w))
    story.append(Spacer(1, 2.5 * mm))

    pack_list = packing_items[:10] if packing_items else [
        "Government photo ID & 2 passport photos (Sikkim permits)",
        "Layered fleece / light windproof jacket for hill evenings",
        "Rain poncho or compact umbrella & grip walking shoes",
        "Power bank, offline cash buffer & basic motion-relief kit",
    ]
    pack_html = "<br/>".join(f"[ ] {_p(item)}" for item in pack_list)
    helpline_html = (
        "<b>National Emergency:</b> 112<br/>"
        "<b>West Bengal Tourist Helpline:</b> 1363<br/>"
        "<b>Ambulance &amp; Medical:</b> 108<br/>"
        "<b>Sikkim Hill Control Room:</b> 03592-202637<br/>"
        "<i>Keep early morning departures on monsoon hill corridors.</i>"
    )

    bottom_tbl = Table(
        [
            [Paragraph("<b>ESSENTIAL GEAR</b>", styles["label"]), Paragraph("<b>REGIONAL HELPLINES</b>", styles["label"])],
            [Paragraph(pack_html, styles["body"]), Paragraph(helpline_html, styles["body"])],
        ],
        colWidths=[usable_w * 0.56, usable_w * 0.44],
    )
    bottom_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PAPER_TINT),
                ("BACKGROUND", (0, 1), (-1, 1), WHITE),
                ("BOX", (0, 0), (-1, -1), 0.75, BORDER_SOFT),
                ("INNERGRID", (0, 0), (-1, -1), 0.45, BORDER_SOFT),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(KeepTogether([bottom_tbl]))

    on_first, on_later = _make_page_decorator(
        {
            "origin": origin,
            "destination": destination,
            "room_code": room_code,
            "generated_by": generated_by,
            "generated_at": generated_at,
            "mood_quote": _pick_mood_quote(destination),
        }
    )
    doc.build(story, onFirstPage=on_first, onLaterPages=on_later)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
