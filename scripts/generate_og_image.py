#!/usr/bin/env python3
"""Generate an editorial 1200x630 OpenGraph ledger image (public/og-image.png) from live index.json.

Uses the app's bundled @fontsource fonts (Anton, Syne, Inter, JetBrains Mono) rendered at 2x
supersampling (2400x1260 -> LANCZOS 1200x630) with crisp Swiss civic-ledger typography and rules.
"""
import io
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
INDEX_JSON = ROOT / "public" / "data" / "index.json"
OUT_PNG = ROOT / "public" / "og-image.png"
FONTS_ROOT = ROOT / "node_modules" / "@fontsource"

_FONT_CACHE: dict[str, bytes] = {}


def load_app_font(rel_path: str, size: int) -> ImageFont.FreeTypeFont:
    p = FONTS_ROOT / rel_path
    key = str(p)
    if key not in _FONT_CACHE:
        tt = TTFont(str(p))
        tt.flavor = None
        buf = io.BytesIO()
        tt.save(buf)
        _FONT_CACHE[key] = buf.getvalue()
    return ImageFont.truetype(io.BytesIO(_FONT_CACHE[key]), size=size)


def fmt_peso(amount: float) -> str:
    abs_v = abs(amount)
    if abs_v >= 1e12:
        return f"PHP {amount / 1e12:.2f}T"
    if abs_v >= 1e9:
        return f"PHP {amount / 1e9:.2f}B"
    if abs_v >= 1e6:
        return f"PHP {amount / 1e6:.1f}M"
    return f"PHP {round(amount):,}"


def draw_scale_mark(draw: ImageDraw.ImageDraw, x: int, y: int, s: int, color: tuple[int, int, int]):
    """Draw the crisp geometric Timbangan (Weighing Scale) brand mark at 2x resolution."""
    u = s / 40.0
    lw_main = max(2, round(2.4 * u))
    lw_thin = max(2, round(1.6 * u))

    # Top ring
    cx = x + 20 * u
    r = 2.4 * u
    draw.ellipse((cx - r, y + 6.2 * u - r, cx + r, y + 6.2 * u + r), outline=color, width=lw_main)
    # Center pillar
    draw.line((cx, y + 8.8 * u, cx, y + 32.5 * u), fill=color, width=lw_main)
    # Beam (slight classic arch)
    draw.line((x + 7.5 * u, y + 13.5 * u, cx, y + 11.8 * u), fill=color, width=lw_main)
    draw.line((cx, y + 11.8 * u, x + 32.5 * u, y + 13.5 * u), fill=color, width=lw_main)
    # Left chains & pan
    draw.line((x + 8.5 * u, y + 13.5 * u, x + 4.6 * u, y + 23.2 * u), fill=color, width=lw_thin)
    draw.line((x + 8.5 * u, y + 13.5 * u, x + 12.4 * u, y + 23.2 * u), fill=color, width=lw_thin)
    draw.chord((x + 3.6 * u, y + 18.8 * u, x + 13.4 * u, y + 27.8 * u), 0, 180, fill=color)
    # Right chains & pan
    draw.line((x + 31.5 * u, y + 13.5 * u, x + 27.6 * u, y + 23.2 * u), fill=color, width=lw_thin)
    draw.line((x + 31.5 * u, y + 13.5 * u, x + 35.4 * u, y + 23.2 * u), fill=color, width=lw_thin)
    draw.chord((x + 26.6 * u, y + 18.8 * u, x + 36.4 * u, y + 27.8 * u), 0, 180, fill=color)
    # Stepped base
    draw.line((x + 14.2 * u, y + 32.5 * u, x + 25.8 * u, y + 32.5 * u), fill=color, width=lw_main)
    draw.line((x + 11.2 * u, y + 35.6 * u, x + 28.8 * u, y + 35.6 * u), fill=color, width=lw_main)


def text_width(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont) -> float:
    bbox = draw.textbbox((0, 0), text, font=font)
    return bbox[2] - bbox[0]


def main():
    data = json.loads(INDEX_JSON.read_text(encoding="utf-8"))
    nat = data["national"]
    summary = data["summary"]

    # 2x supersampled canvas for print-grade anti-aliasing
    S = 2
    W, H = 1200 * S, 630 * S

    # Archival civic-ledger palette (zero glows, zero neon borders)
    BG = (11, 14, 22)           # #0b0e16
    BG_BAND = (8, 10, 16)       # #080a10
    RULE = (34, 41, 56)         # crisp 1px architectural hairline
    RULE_SOFT = (24, 30, 43)    # subtle inner divider
    IVORY = (242, 240, 234)     # #f2f0ea
    MUTED = (164, 173, 191)     # #a4adbf
    DIM = (136, 145, 165)       # #8891a5 (legible after social JPEG compression)
    GOLD = (252, 209, 22)       # #fcd116
    EMERALD = (76, 195, 138)    # #4cc38a
    CORAL = (255, 122, 134)     # #ff7a86
    PH_BLUE = (0, 56, 168)      # #0038a8
    PH_RED = (206, 17, 38)      # #ce1126
    TRACK = (28, 35, 50)

    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)

    # Exact site fonts at 2x
    f_brand = load_app_font("syne/files/syne-latin-700-normal.woff", 24 * S)
    f_display = load_app_font("anton/files/anton-latin-400-normal.woff", 70 * S)
    f_metric = load_app_font("anton/files/anton-latin-400-normal.woff", 66 * S)
    f_stat = load_app_font("anton/files/anton-latin-400-normal.woff", 28 * S)
    f_body = load_app_font("inter/files/inter-latin-400-normal.woff", 20 * S)
    f_label = load_app_font("inter/files/inter-latin-600-normal.woff", 15 * S)
    f_small = load_app_font("inter/files/inter-latin-400-normal.woff", 14 * S)
    f_mono = load_app_font("jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff", 13 * S)
    f_mono_md = load_app_font("jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff", 13 * S)
    f_mono_sm = load_app_font("jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff", 12 * S)

    # 1. Top 4px Philippine Flag hairline (matches SiteNav)
    draw.rectangle((0, 0, 540 * S, 4 * S), fill=PH_BLUE)
    draw.rectangle((540 * S, 0, 660 * S, 4 * S), fill=GOLD)
    draw.rectangle((660 * S, 0, W, 4 * S), fill=PH_RED)

    # Structural coordinates (logical 1200x630 scaled by S)
    MX = 60 * S
    RX = 1140 * S
    TOP_RULE_Y = 104 * S
    BOT_RULE_Y = 556 * S
    SPLIT_X = 720 * S

    # Bottom colophon band
    draw.rectangle((0, BOT_RULE_Y, W, H), fill=BG_BAND)

    # Crisp architectural hairlines
    draw.line((MX, TOP_RULE_Y, RX, TOP_RULE_Y), fill=RULE, width=S)
    draw.line((0, BOT_RULE_Y, W, BOT_RULE_Y), fill=RULE, width=S)
    draw.line((SPLIT_X, TOP_RULE_Y + 24 * S, SPLIT_X, BOT_RULE_Y - 24 * S), fill=RULE, width=S)

    # 2. Masthead (y = 34..86)
    draw_scale_mark(draw, MX, 36 * S, 38 * S, GOLD)
    draw.text((MX + 48 * S, 39 * S), "IskorWrapped?", font=f_brand, fill=IVORY)
    brand_w = text_width(draw, "IskorWrapped?", f_brand)
    draw.text((MX + 48 * S + brand_w + 14 * S, 47 * S), "A place score, wrapped.", font=f_small, fill=MUTED)

    edition_txt = "Philippine public records ledger  ·  2026 edition"
    ew = text_width(draw, edition_txt, f_mono)
    draw.text((RX - ew, 48 * S), edition_txt, font=f_mono, fill=MUTED)

    # 3. Left Editorial Zone (x = 60..690)
    # Crisp kicker
    draw.text((MX, 138 * S), "COA LGU Audits  ·  DPWH Public Works  ·  PSA & DOLE", font=f_mono, fill=MUTED)

    # Editorial sentence-case Anton display headline (high authority, zero shouty bloat)
    draw.text((MX, 172 * S), "Every city and town,", font=f_display, fill=IVORY)
    draw.text((MX, 256 * S), "on the public record.", font=f_display, fill=GOLD)

    # Two-line crisp Inter deck
    draw.text((MX, 358 * S), "What got built, what remains at 0% progress, and what", font=f_body, fill=MUTED)
    draw.text((MX, 388 * S), "state auditors asked offices to explain—by place.", font=f_body, fill=MUTED)

    # Ruled 3-column coverage strip (no pill badges!)
    STRIP_Y = 450 * S
    draw.line((MX, STRIP_Y, SPLIT_X - 36 * S, STRIP_Y), fill=RULE_SOFT, width=S)

    cols = [
        (f"{summary['totalPlaces']:,}", "Places indexed"),
        ("CY 2017–2025", "LGU COA audits"),
        ("FY 2022–2025", "DPWH contracts"),
    ]
    col_step = 212 * S
    for idx, (val, lbl) in enumerate(cols):
        cx = MX + idx * col_step
        if idx > 0:
            draw.line((cx - 16 * S, STRIP_Y + 14 * S, cx - 16 * S, STRIP_Y + 72 * S), fill=RULE_SOFT, width=S)
        draw.text((cx, STRIP_Y + 16 * S), val, font=f_stat, fill=IVORY)
        draw.text((cx, STRIP_Y + 54 * S), lbl, font=f_mono_sm, fill=DIM)

    # 4. Right Ledger Zone (x = 754..1140) — two open ruled data blocks
    LX = SPLIT_X + 36 * S
    BAR_W = RX - LX

    # Block 1: National DPWH Works Finished
    B1_Y = 138 * S
    draw.rectangle((LX, B1_Y + 4 * S, LX + 8 * S, B1_Y + 12 * S), fill=EMERALD)
    draw.text((LX + 16 * S, B1_Y), "National DPWH works finished", font=f_label, fill=IVORY)

    completed_str = f"{nat['dpwh']['completedCount']:,}"
    draw.text((LX, B1_Y + 26 * S), completed_str, font=f_metric, fill=IVORY)

    # Completion progress bar (actual data viz!)
    finish_pct = float(nat["dpwh"]["pastYearsFinishRatePct"])
    BAR1_Y = B1_Y + 120 * S
    draw.rectangle((LX, BAR1_Y, RX, BAR1_Y + 5 * S), fill=TRACK)
    draw.rectangle((LX, BAR1_Y, LX + int(BAR_W * (finish_pct / 100.0)), BAR1_Y + 5 * S), fill=EMERALD)

    draw.text(
        (LX, BAR1_Y + 15 * S),
        f"{finish_pct:.1f}% of FY 2022–2024 projects completed",
        font=f_small,
        fill=IVORY,
    )
    draw.text(
        (LX, BAR1_Y + 37 * S),
        f"{fmt_peso(nat['dpwh']['completedBudgetPhp'])} completed contract budget",
        font=f_mono_sm,
        fill=DIM,
    )

    # Clean horizontal ledger rule between Block 1 and Block 2
    MID_Y = 336 * S
    draw.line((LX, MID_Y, RX, MID_Y), fill=RULE, width=S)

    # Block 2: Direct LGU COA Flags + 0% DPWH
    B2_Y = 358 * S
    draw.rectangle((LX, B2_Y + 4 * S, LX + 8 * S, B2_Y + 12 * S), fill=GOLD)
    draw.text((LX + 16 * S, B2_Y), "Direct COA flags + 0% DPWH", font=f_label, fill=IVORY)

    total_str = fmt_peso(nat["totalFlaggedAndStalledPhp"])
    draw.text((LX, B2_Y + 24 * S), total_str, font=f_metric, fill=GOLD)

    # Proportion bar: Direct COA (coral) vs 0% DPWH (gold)
    direct_coa = float(nat["coa"]["directSpendingFlagsPhp"])
    stalled_dpwh = float(nat["dpwh"]["stalledBudgetPhp"])
    tot_combined = max(1.0, direct_coa + stalled_dpwh)
    coa_w = int(BAR_W * (direct_coa / tot_combined))

    BAR2_Y = B2_Y + 118 * S
    draw.rectangle((LX, BAR2_Y, LX + coa_w, BAR2_Y + 5 * S), fill=CORAL)
    draw.rectangle((LX + coa_w + 3 * S, BAR2_Y, RX, BAR2_Y + 5 * S), fill=GOLD)

    draw.text(
        (LX, BAR2_Y + 15 * S),
        f"Direct COA {fmt_peso(direct_coa)}  ·  0% DPWH {fmt_peso(stalled_dpwh)}",
        font=f_mono_sm,
        fill=IVORY,
    )
    draw.text(
        (LX, BAR2_Y + 37 * S),
        f"Excl. {fmt_peso(nat['coa']['bookkeepingNotesPhp'])} property & ledger notes",
        font=f_mono_sm,
        fill=DIM,
    )

    # 5. Bottom Colophon Bar (y = 556..630)
    COL_Y = 584 * S
    draw.text((MX, COL_Y), "iskorwrapped.site", font=f_mono_md, fill=IVORY)
    dom_w = text_width(draw, "iskorwrapped.site", f_mono_md)
    draw.text(
        (MX + dom_w + 14 * S, COL_Y),
        "·  BetterGovPH (Hugging Face), PSA OpenSTAT, DOLE-NWPC",
        font=f_mono_sm,
        fill=MUTED,
    )

    right_col = f"Snapshot {data['generatedAt'][:10]}  ·  Public records, not a verdict"
    rcw = text_width(draw, right_col, f_mono_sm)
    draw.text((RX - rcw, COL_Y), right_col, font=f_mono_sm, fill=DIM)

    # Downsample 2x -> 1200x630 with LANCZOS for razor-sharp output
    out_img = img.resize((1200, 630), Image.Resampling.LANCZOS)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(OUT_PNG, format="PNG", optimize=True)
    print(f"Wrote {OUT_PNG} ({OUT_PNG.stat().st_size / 1e3:.1f} KB)")


if __name__ == "__main__":
    main()
