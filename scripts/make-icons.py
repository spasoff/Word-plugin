"""Draws the ribbon icons (16/32/80 px) into public/assets.

Run: python3 scripts/make-icons.py            # all icons
     python3 scripts/make-icons.py hectare ton  # only these
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "assets"
# Same colours as the task pane tiles (src/addin/taskpane.css).
NAVY, GOLD, TEAL, PLUM, WHITE = (31, 58, 95), (184, 145, 58), (31, 111, 107), (91, 58, 99), (255, 255, 255)
FONTS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "C:/Windows/Fonts/DejaVuSans-Bold.ttf", "C:/Windows/Fonts/arialbd.ttf"]
BOLD = next(f for f in FONTS if Path(f).exists())

# name: (glyph, background)
ICONS = {
    "logo": ("1→а", NAVY), "apply": ("✓", GOLD), "panel": ("☰", NAVY), "lang-bg": ("БГ", NAVY), "lang-en": ("EN", NAVY),
    "number": ("123", NAVY), "ordinal": ("1-ви", NAVY), "percent": ("%", NAVY),
    "fraction": ("½", NAVY), "fractionOver": ("a/b", NAVY),
    "eur": ("€", GOLD), "bgn": ("лв", GOLD), "usd": ("$", GOLD),
    "meter": ("м", TEAL), "sqm": ("м²", TEAL), "cubic": ("м³", TEAL), "decare": ("дка", TEAL),
    "hectare": ("ха", TEAL), "kilogram": ("кг", TEAL), "ton": ("т", TEAL),
    "date": ("31", PLUM), "time": ("ч", PLUM), "id": ("#", PLUM), "idDigits": ("1·2", PLUM),
}

def draw(glyph, bg, size):
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = s // 16
    d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=s // 5, fill=bg)
    box = s - 4 * pad
    fsize = box
    while fsize > 4:
        font = ImageFont.truetype(BOLD, fsize)
        l, t, r, b = d.textbbox((0, 0), glyph, font=font)
        if r - l <= box * 0.86 and b - t <= box * 0.7:
            break
        fsize -= 2
    d.text((s / 2, s / 2), glyph, font=font, fill=WHITE, anchor="mm")
    return img.resize((size, size), Image.LANCZOS)

OUT.mkdir(parents=True, exist_ok=True)
only = sys.argv[1:]
for name, (glyph, bg) in ICONS.items():
    if only and name not in only:
        continue
    for size in (16, 32, 64, 80, 128):
        draw(glyph, bg, size).save(OUT / f"{name}-{size}.png")
print(f"{len(only) or len(ICONS)} icons written to {OUT}")
