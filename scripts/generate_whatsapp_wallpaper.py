"""Generate soft-cream WhatsApp wallpaper at print-ready (~4K) resolution."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
# Prefer a committed low-res source snapshot if present; else current production tile.
SRC_CANDIDATES = [
    ROOT / "static" / "img" / "whatsapp-wallpaper-source.png",
    ROOT / "static" / "img" / "whatsapp-wallpaper.png",
]
OUT = ROOT / "static" / "img" / "whatsapp-wallpaper.png"
# Preview is a throwaway dev artifact — keep it out of static/ so it is never
# shipped or committed.
PREVIEW = ROOT / "generated" / "whatsapp-wallpaper-preview.png"

# 1080px wide is plenty: the doodle tile stretches to card/hero width on screen
# and is still crisp for a 5in print, while decoding ~4x fewer pixels than the
# old 2160×4496 asset (the source art is only 492px wide, so nothing is lost).
TARGET_SIZE = (1080, 2249)  # same aspect as 492×1024, screen + print friendly

SRC_LUM_MIN = 222.0
SRC_LUM_MAX = 253.0

OUT_BG = (254, 253, 250)
OUT_LINE = (218, 215, 208)

LINE_CURVE = 1.42
LINE_FLOOR = 0.26


def luminance(r: int, g: int, b: int) -> float:
    return 0.299 * r + 0.587 * g + 0.114 * b


def line_strength(r: int, g: int, b: int) -> float:
    span = SRC_LUM_MAX - SRC_LUM_MIN
    t = max(0.0, min(1.0, (luminance(r, g, b) - SRC_LUM_MIN) / span))
    t = t**LINE_CURVE
    strength = 1.0 - t
    if strength <= LINE_FLOOR:
        return 0.0
    return min(1.0, (strength - LINE_FLOOR) / (1.0 - LINE_FLOOR))


def blend_cream(strength: float) -> tuple[int, int, int]:
    s = max(0.0, min(1.0, strength))
    return (
        int(OUT_BG[0] + s * (OUT_LINE[0] - OUT_BG[0])),
        int(OUT_BG[1] + s * (OUT_LINE[1] - OUT_BG[1])),
        int(OUT_BG[2] + s * (OUT_LINE[2] - OUT_BG[2])),
    )


def thin_strength_map(strengths: list[float], size: tuple[int, int]) -> list[float]:
    mask = Image.new("L", size)
    mask.putdata([int(round(s * 255)) for s in strengths])
    mask = mask.filter(ImageFilter.MinFilter(3))
    thinned = [v / 255.0 for v in mask.getdata()]
    return [s * 0.82 + t * 0.18 for s, t in zip(strengths, thinned)]


def looks_like_warm_cream(img: Image.Image) -> bool:
    """Heuristic: warm cream originals have high luminance and warmer R than B."""
    sample = img.resize((32, 32), Image.Resampling.BOX).convert("RGB")
    pixels = list(sample.getdata())
    avg_r = sum(p[0] for p in pixels) / len(pixels)
    avg_b = sum(p[2] for p in pixels) / len(pixels)
    avg_l = sum(luminance(*p) for p in pixels) / len(pixels)
    return avg_l > 220 and (avg_r - avg_b) > 4


def recolor_image(img: Image.Image) -> Image.Image:
    src = img.convert("RGB")
    size = src.size
    strengths = [line_strength(*px) for px in src.getdata()]
    strengths = thin_strength_map(strengths, size)
    out = Image.new("RGB", size)
    out.putdata([blend_cream(s) for s in strengths])
    return out


def resolve_source() -> Path:
    for path in SRC_CANDIDATES:
        if path.exists():
            return path
    raise SystemExit("No wallpaper source found")


def main() -> None:
    src_path = resolve_source()
    img = Image.open(src_path).convert("RGB")
    print(f"Source: {src_path} ({img.size[0]}x{img.size[1]})")

    if looks_like_warm_cream(img):
        print("Detected warm cream source — applying soft-cream remap")
        soft = recolor_image(img)
    else:
        print("Source already looks soft/neutral — skipping remap")
        soft = img

    soft.save(PREVIEW, optimize=True)
    print(f"Preview saved: {PREVIEW} ({soft.size[0]}x{soft.size[1]})")

    hi_res = soft.resize(TARGET_SIZE, Image.Resampling.LANCZOS)
    # The art only spans a narrow cream→grey range, so a small palette is
    # visually identical but a fraction of the file size (faster page loads).
    hi_res = hi_res.quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    hi_res.save(OUT, optimize=True)
    print(f"Production wallpaper saved: {OUT} ({hi_res.size[0]}x{hi_res.size[1]})")
    print(f"BG {OUT_BG}  lines {OUT_LINE}")


if __name__ == "__main__":
    main()
