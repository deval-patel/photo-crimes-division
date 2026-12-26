#!/usr/bin/env python3
"""
Converts generated evidence images, test fixtures, and app icon into optimized
production assets under public/evidence/, public/icons/, and tests/fixtures/.
"""

from __future__ import annotations

import io
import os
import random
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/8f23f308efa79ce0a829e696d213782a"
)

EVIDENCE_OUT = ROOT / "public" / "evidence"
ICONS_OUT = ROOT / "public" / "icons"
FIXTURES_OUT = ROOT / "tests" / "fixtures"

MAX_EVIDENCE_WIDTH = 800
MAX_FIXTURE_WIDTH = 960
MAX_WEBP_BYTES = 150 * 1024  # Strictly under 150 KB

# Explicit mapping ensures v2 replacements are picked deterministically.
EVIDENCE_SOURCES: dict[str, str] = {
    "case-01-bad": "case_01_bad_1798140738859.jpg",
    "case-01-good": "case_01_good_1798140711663.jpg",
    "case-02-bad": "case_02_bad_1798140768651.jpg",
    "case-02-good": "case_02_good_1798140707014.jpg",
    "case-03-bad": "case_03_bad_1798140711142.jpg",
    "case-03-good": "case_03_good_1798140742032.jpg",
    "case-04-bad": "case_04_bad_1798140742416.jpg",
    "case-04-good": "case_04_good_1798140708450.jpg",
    "case-05-bad": "case_05_bad_1798141099087.jpg",
    "case-05-good": "case_05_good_1798140710715.jpg",
    "case-06-bad": "case_06_bad_1798140757963.jpg",
    "case-06-good": "case_06_good_1798140710240.jpg",
    "case-07-bad": "case_07_bad_1798141255163.jpg",
    "case-07-good": "case_07_good_1798140937539.jpg",
    "case-08-bad": "case_08_bad_1798141125506.jpg",
    "case-08-good": "case_08_good_1798140935621.jpg",
    "case-09-bad": "case_09_bad_1798141136489.jpg",
    "case-09-good": "case_09_good_1798140939389.jpg",
    "case-10-bad": "case_10_bad_1798141135032.jpg",
    "case-10-good": "case_10_good_1798140938165.jpg",
    "case-11-bad": "case_11_bad_1798141134822.jpg",
    "case-11-good": "case_11_good_1798140948173.jpg",
    "case-12-bad": "case_12_bad_v2_1798141347096.jpg",
    "case-12-good": "case_12_good_1798141124403.jpg",
}

FIXTURE_SOURCES: dict[str, str] = {
    "sky-hog.png": "case_03_bad_1798140711142.jpg",
    "sky-good.png": "case_03_good_1798140742032.jpg",
    "eyes-closed.png": "case_08_bad_1798141125506.jpg",
    "eyes-open.png": "case_08_good_1798140935621.jpg",
}

ICON_SOURCE = "app_icon_1798141289405.jpg"
ICON_BG = (19, 18, 16)  # #131210


def resize_max_width(img: Image.Image, max_width: int) -> Image.Image:
    if img.width <= max_width:
        return img
    ratio = max_width / float(img.width)
    new_size = (max_width, max(1, round(img.height * ratio)))
    return img.resize(new_size, Image.Resampling.LANCZOS)


def apply_evidence_polish(name: str, img: Image.Image) -> Image.Image:
    """Applies subtle realistic optical-defect finishing where AI edits stayed too clean."""
    if name == "case-01-bad":
        # Add milky fingerprint veil + slight softness on top of the generated diagonal flares.
        soft = img.filter(ImageFilter.GaussianBlur(radius=1.15))
        soft = ImageEnhance.Contrast(soft).enhance(0.84)
        veil = Image.new("RGB", soft.size, (226, 218, 206))
        return Image.blend(soft, veil, 0.14)

    if name == "case-05-bad":
        # Simulate brutal 30x handheld digital zoom: mushy down/up scaling, ringing halos, JPEG blocks.
        w, h = img.size
        tiny = img.resize((max(1, w // 7), max(1, h // 7)), Image.Resampling.BILINEAR)
        tiny = tiny.filter(ImageFilter.GaussianBlur(radius=0.35))
        up = tiny.resize((w, h), Image.Resampling.BILINEAR)
        ringed = up.filter(ImageFilter.UnsharpMask(radius=2.6, percent=240, threshold=2))
        buf = io.BytesIO()
        ringed.save(buf, format="JPEG", quality=20, subsampling=2)
        buf.seek(0)
        return Image.open(buf).convert("RGB")

    if name == "case-07-bad":
        # Deepen shadow crush and sprinkle deterministic high-ISO night grain.
        dark = ImageEnhance.Brightness(img).enhance(0.68)
        dark = dark.filter(ImageFilter.GaussianBlur(radius=0.55))
        rng = random.Random(2026)
        px = dark.load()
        w, h = dark.size
        for y in range(h):
            for x in range(w):
                r, g, b = px[x, y]
                lum = (r + g + b) // 3
                # Stronger color/luma grain in dark sky & shadows.
                amp = 22 if lum < 90 else 9
                n = rng.randint(-amp, amp)
                cr = rng.randint(-6, 6) if lum < 90 else 0
                cb = rng.randint(-7, 7) if lum < 90 else 0
                px[x, y] = (
                    max(0, min(255, r + n + cr)),
                    max(0, min(255, g + n)),
                    max(0, min(255, b + n + cb)),
                )
        return dark

    return img


def save_webp_under_limit(img: Image.Image, out_path: Path) -> tuple[int, int]:
    """Saves RGB image as WebP starting at quality=80, stepping down only if >= 150 KB."""
    for quality in (80, 78, 74, 70, 66, 60, 52):
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=quality, method=6)
        data = buf.getvalue()
        if len(data) < MAX_WEBP_BYTES:
            out_path.write_bytes(data)
            return len(data), quality
    raise RuntimeError(f"Could not compress {out_path.name} under {MAX_WEBP_BYTES} bytes")


def export_icons() -> None:
    src = ARTIFACT_DIR / ICON_SOURCE
    base = Image.open(src).convert("RGB")
    corner_px = base.getpixel((8, 8))
    print(f"App icon source: {base.size}, corner sample RGB={corner_px} (target #131210={ICON_BG})")

    # Standard icons (full bleed square)
    for filename, size in (
        ("icon-192.png", 192),
        ("icon-512.png", 512),
        ("apple-touch-icon.png", 180),
    ):
        out = base.resize((size, size), Image.Resampling.LANCZOS)
        out_path = ICONS_OUT / filename
        out.save(out_path, format="PNG", optimize=True)
        print(f"  icon {filename}: {size}x{size} ({out_path.stat().st_size:,} B)")

    # Maskable icon: 512x512 with 15% safe-zone padding on every edge (inner 70% = 358x358)
    # Use sampled corner RGB so there is zero seam between safe-zone border and emblem backdrop.
    canvas = Image.new("RGB", (512, 512), corner_px)
    inner_size = round(512 * 0.70)
    inner = base.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    offset = (512 - inner_size) // 2
    canvas.paste(inner, (offset, offset))
    mask_path = ICONS_OUT / "maskable-512.png"
    canvas.save(mask_path, format="PNG", optimize=True)
    print(
        f"  icon maskable-512.png: 512x512 (inner {inner_size}x{inner_size} at +{offset}px, bg={corner_px}, {mask_path.stat().st_size:,} B)"
    )


def main() -> None:
    EVIDENCE_OUT.mkdir(parents=True, exist_ok=True)
    ICONS_OUT.mkdir(parents=True, exist_ok=True)
    FIXTURES_OUT.mkdir(parents=True, exist_ok=True)

    print("Converting 24 evidence images -> public/evidence/*.webp")
    total_webp = 0
    for key, src_name in EVIDENCE_SOURCES.items():
        src_path = ARTIFACT_DIR / src_name
        if not src_path.exists():
            raise FileNotFoundError(f"Missing generated source: {src_path}")
        img = Image.open(src_path).convert("RGB")
        img = resize_max_width(img, MAX_EVIDENCE_WIDTH)
        img = apply_evidence_polish(key, img)
        out_path = EVIDENCE_OUT / f"{key}.webp"
        size_bytes, q = save_webp_under_limit(img, out_path)
        total_webp += size_bytes
        print(f"  {out_path.name}: {img.width}x{img.height} q={q} {size_bytes / 1024:.1f} KB")

    assert len(EVIDENCE_SOURCES) == 24
    print(f"Total evidence WebP weight: {total_webp / 1024:.1f} KB ({len(EVIDENCE_SOURCES)} files)\n")

    print("Exporting 4 test fixtures -> tests/fixtures/*.png")
    for out_name, src_name in FIXTURE_SOURCES.items():
        src_path = ARTIFACT_DIR / src_name
        img = Image.open(src_path).convert("RGB")
        img = resize_max_width(img, MAX_FIXTURE_WIDTH)
        out_path = FIXTURES_OUT / out_name
        img.save(out_path, format="PNG", optimize=True)
        print(f"  {out_name}: {img.width}x{img.height} {out_path.stat().st_size / 1024:.1f} KB")
    print()

    print("Exporting 4 app icons -> public/icons/*.png")
    export_icons()

    # Final strict verification pass
    for p in sorted(EVIDENCE_OUT.glob("*.webp")):
        assert p.stat().st_size < MAX_WEBP_BYTES, f"{p.name} exceeds 150 KB!"
    print("\nALL ASSETS CONVERTED AND VERIFIED (< 150 KB WebP limit).")


if __name__ == "__main__":
    main()
