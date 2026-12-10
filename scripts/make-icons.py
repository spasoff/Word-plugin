"""Draws the ribbon icons (16/32/80 px) into public/assets. Run: python3 scripts/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "assets"
NAVY, GOLD, WHITE = (31, 58, 95), (200, 162, 74), (255, 255, 255)
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# name: (glyph, background)
ICONS = {
    "logo": ("1→а", NAVY), "apply": ("✓", GOLD), "panel": ("☰", NAVY), "lang": ("БГ", NAVY),
    "number": ("123", NAVY), "ordinal": ("1-ви", NAVY), "percent": ("%", NAVY),
    "fraction": ("½", NAVY), "fractionOver": ("a/b", NAVY),
    "eur": ("€", GOLD), "bgn": ("лв", GOLD), "usd": ("$", GOLD),
    "meter": ("м", NAVY), "sqm": ("м²", NAVY), "cubic": ("м³", NAVY), "decare": ("дка", NAVY),
    "date": ("31", NAVY), "time": ("ч", NAVY), "id": ("#", NAVY), "idDigits": ("1·2", NAVY),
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
for name, (glyph, bg) in ICONS.items():
    for size in (16, 32, 64, 80, 128):
        draw(glyph, bg, size).save(OUT / f"{name}-{size}.png")
print(f"{len(ICONS)} icons written to {OUT}")
