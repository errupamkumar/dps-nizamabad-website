"""
Image pipeline for the DPS Nizamabad website.

Reads the original artwork in /assets-source and writes web-ready derivatives
into /src/assets/img (WebP photos, responsive widths) and /public (favicons).

Run once after adding or replacing a source image:
    python scripts/optimize_images.py

Requires Pillow (pip install pillow).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-source"
OUT = ROOT / "src" / "assets" / "img"
PUBLIC = ROOT / "public"

# name -> (source file, crop box or None, output widths)
PHOTOS = {
    "campus": ("campus-hero.jpg", None, (1344, 768)),
    "classroom": ("modern-classroom.jpg", None, (1344, 768)),
    "labs": ("smart-labs.jpg", None, (1344, 768)),
    "golf": ("sports-golf.jpg", None, (1344, 768)),
    # Focused crops cut from the wide photos
    "arts-music": ("modern-classroom.jpg", (800, 180, 1344, 700), (544,)),
    "skating": ("sports-golf.jpg", (640, 140, 1344, 560), (704,)),
    "robotics": ("smart-labs.jpg", (250, 330, 1000, 756), (750,)),
    "campus-walk": ("campus-hero.jpg", (560, 280, 1344, 756), (784,)),
}


def save_webp(img: Image.Image, path: Path, quality: int = 78) -> None:
    img.save(path, "WEBP", quality=quality, method=6)
    print(f"  {path.relative_to(ROOT)}  {img.size[0]}x{img.size[1]}  {path.stat().st_size // 1024} KB")


def build_photos() -> None:
    print("Photos")
    for name, (file, box, widths) in PHOTOS.items():
        img = Image.open(SRC / file).convert("RGB")
        if box:
            img = img.crop(box)
        for w in widths:
            h = round(img.height * w / img.width)
            resized = img if w == img.width else img.resize((w, h), Image.LANCZOS)
            save_webp(resized, OUT / f"{name}-{w}.webp")

    # Admissions poster: WebP for the page, JPEG kept for social sharing (og:image)
    poster = Image.open(SRC / "admissions-promo.jpg").convert("RGB")
    save_webp(poster, OUT / "admissions-poster-1024.webp", quality=85)
    poster.save(OUT / "admissions-poster.jpg", "JPEG", quality=85, optimize=True, progressive=True)


def extract_logo() -> Image.Image:
    """Cut the official D.P.S.E crest out of the admissions poster and drop its white backdrop."""
    poster = Image.open(SRC / "admissions-promo.jpg").convert("RGB")
    crop = poster.crop((10, 28, 165, 160))
    w, h = crop.size

    # Flood-fill the light backdrop from the corners; the crest is enclosed by navy outlines.
    light = crop.convert("L").point(lambda v: 255 if v > 170 else 0)
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if light.getpixel(corner) == 255:
            ImageDraw.floodfill(light, corner, 128)
    mask = light.point(lambda v: 0 if v == 128 else 255)

    scale = 4
    big = crop.resize((w * scale, h * scale), Image.LANCZOS).convert("RGBA")
    alpha = mask.resize((w * scale, h * scale), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    big.putalpha(alpha)
    return big.crop(big.getbbox())


def build_brand() -> None:
    print("Brand")
    logo = extract_logo()
    # PNG (for structured data / email use) quantised to a palette with alpha to keep it small
    logo.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(OUT / "logo.png", optimize=True)
    logo.save(OUT / "logo-512.webp", "WEBP", quality=90, method=6)
    small = logo.resize((200, round(logo.height * 200 / logo.width)), Image.LANCZOS)
    small.save(OUT / "logo-200.webp", "WEBP", quality=90, method=6)
    for name in ("logo.png", "logo-512.webp", "logo-200.webp"):
        print(f"  src/assets/img/{name}  {(OUT / name).stat().st_size // 1024} KB")

    def square(size: int, background=(255, 255, 255, 255), pad: float = 0.08) -> Image.Image:
        canvas = Image.new("RGBA", (size, size), background)
        inner = int(size * (1 - 2 * pad))
        ratio = min(inner / logo.width, inner / logo.height)
        mark = logo.resize((round(logo.width * ratio), round(logo.height * ratio)), Image.LANCZOS)
        canvas.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
        return canvas

    square(32, (0, 0, 0, 0), 0.0).save(PUBLIC / "favicon-32.png")
    square(180).convert("RGB").save(PUBLIC / "apple-touch-icon.png")
    square(192).save(PUBLIC / "icon-192.png")
    square(512).save(PUBLIC / "icon-512.png")
    square(48, (0, 0, 0, 0), 0.0).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("  public/ favicons written")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    build_photos()
    build_brand()
