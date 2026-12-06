#!/usr/bin/env python3
"""
Generate verified NEXA Kitt Browser branding assets for brave-core@v1.100.62.

Reads source artwork from assets/nexa_logo.png and emits all PNG, multi-size
Windows ICO, tile, monochrome, and wordmark assets into
brave-engine/branding/theme/app/theme/ matching brave-core's exact dimensions.
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Iterable, Tuple

from PIL import Image, ImageDraw, ImageFont


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = REPO_ROOT / "assets" / "nexa_logo.png"
DEFAULT_OUT_DIR = REPO_ROOT / "brave-engine" / "branding" / "theme" / "app" / "theme"
DEFAULT_FONT_PATH = Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf")

ICO_SIZES = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]

CHANNEL_BADGES = {
    "development": ("DEV", (14, 116, 144, 255)),   # Teal/Cyan
    "beta": ("BETA", (217, 119, 6, 255)),          # Amber
    "dev": ("DV", (37, 99, 235, 255)),             # Blue
    "nightly": ("NGT", (124, 58, 237, 255)),       # Violet
}

PRODUCT_LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <rect x="64" y="64" width="126" height="384" rx="14" fill="#1FA83D"/>
  <polygon points="64,196 190,64 190,224 64,344" fill="#77D11D"/>
  <polygon points="64,394 190,274 190,448 64,448" fill="#169236"/>
  <polygon points="190,64 322,224 322,448 190,284" fill="#18A33C"/>
  <rect x="322" y="64" width="126" height="384" rx="14" fill="#77D11D"/>
  <polygon points="322,212 448,320 322,448" fill="#125D24"/>
</svg>
"""


def load_font(font_path: Path, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    if font_path.exists():
        return ImageFont.truetype(str(font_path), size=size)
    return ImageFont.load_default()


def crop_square_logo(source_path: Path) -> Image.Image:
    """Crop transparent margins around the NEXA mark and pad into a tight square."""
    im = Image.open(source_path).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    side = max(im.width, im.height)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    return square


def render_square_icon(logo_square: Image.Image, size: int, padding_ratio: float = 0.08) -> Image.Image:
    """Render the NEXA logo centered on a transparent square canvas."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = max(1, round(size * (1.0 - 2.0 * padding_ratio)))
    resized = logo_square.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = ((size - inner) // 2, (size - inner) // 2)
    canvas.paste(resized, offset, resized)
    return canvas


def render_monochrome_icon(logo_square: Image.Image, size: int) -> Image.Image:
    """Render crisp white monochrome icon preserving alpha for tray/menu usage."""
    base = render_square_icon(logo_square, size, padding_ratio=0.06)
    alpha = base.split()[3]
    mono = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    mono.putalpha(alpha)
    return mono


def render_channel_icon(
    logo_square: Image.Image,
    size: int,
    channel: str,
    font_path: Path,
) -> Image.Image:
    """Render channel icon variant with a high-contrast corner pill badge."""
    base = render_square_icon(logo_square, size, padding_ratio=0.08)
    label, color = CHANNEL_BADGES[channel]
    draw = ImageDraw.Draw(base)

    if size <= 20:
        r = max(3, round(size * 0.22))
        x0, y0 = size - r * 2 - 1, size - r * 2 - 1
        draw.ellipse((x0, y0, size - 1, size - 1), fill=color, outline=(255, 255, 255, 235), width=1)
        return base

    pill_h = max(10, round(size * 0.28))
    pill_w = max(14, round(size * (0.48 if len(label) <= 3 else 0.58)))
    pad = max(1, round(size * 0.03))
    x1, y1 = size - pad, size - pad
    x0, y0 = x1 - pill_w, y1 - pill_h
    radius = max(3, pill_h // 3)
    draw.rounded_rectangle(
        (x0, y0, x1, y1),
        radius=radius,
        fill=color,
        outline=(255, 255, 255, 230),
        width=max(1, round(size * 0.02)),
    )

    if size >= 48:
        font_size = max(8, round(pill_h * 0.56))
        font = load_font(font_path, font_size)
        tb = draw.textbbox((0, 0), label, font=font)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        tx = x0 + (pill_w - tw) / 2 - tb[0]
        ty = y0 + (pill_h - th) / 2 - tb[1]
        draw.text((tx, ty), label, font=font, fill=(255, 255, 255, 255))

    return base


def render_wordmark(
    logo_square: Image.Image,
    width: int,
    height: int,
    text_color: Tuple[int, int, int, int],
    font_path: Path,
) -> Image.Image:
    """Render NEXA horizontal wordmark (N icon + NEXA) matching exact pixel box."""
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    pad_x = max(1, round(width * 0.02))
    icon_size = max(10, round(height * 0.84))
    gap = max(2, round(width * 0.045))
    icon = logo_square.resize((icon_size, icon_size), Image.Resampling.LANCZOS)

    avail_text_w = max(8, width - pad_x * 2 - icon_size - gap)
    text = "NEXA"

    font_size = max(8, round(height * 0.78))
    font = load_font(font_path, font_size)
    while font_size > 6:
        tb = draw.textbbox((0, 0), text, font=font)
        tw = tb[2] - tb[0]
        th = tb[3] - tb[1]
        if tw <= avail_text_w and th <= round(height * 0.78):
            break
        font_size -= 1
        font = load_font(font_path, font_size)

    tb = draw.textbbox((0, 0), text, font=font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]

    content_w = icon_size + gap + tw
    start_x = max(0, (width - content_w) // 2)
    icon_y = (height - icon_size) // 2
    canvas.paste(icon, (start_x, icon_y), icon)

    text_x = start_x + icon_size + gap - tb[0]
    text_y = (height - th) / 2 - tb[1]
    draw.text((text_x, text_y), text, font=font, fill=text_color)
    return canvas


def save_png(im: Image.Image, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, format="PNG")


def save_ico(master_256: Image.Image, dest: Path, sizes: Iterable[Tuple[int, int]] = ICO_SIZES) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    size_list = list(sizes)
    frames = [master_256.resize(s, Image.Resampling.LANCZOS) for s in size_list]
    # Pillow ICO writer uses the primary image + append_images for exact per-size frames.
    frames[-1].save(
        dest,
        format="ICO",
        sizes=size_list,
        append_images=frames[:-1],
    )


def generate_assets(source_path: Path, out_dir: Path, font_path: Path) -> list[Path]:
    """Generate all brave-core theme assets and return written file paths."""
    logo_square = crop_square_logo(source_path)
    written: list[Path] = []

    brave_dir = out_dir / "brave"
    win_dir = brave_dir / "win"
    tiles_dir = win_dir / "tiles"
    scale_100 = out_dir / "default_100_percent" / "brave"
    scale_200 = out_dir / "default_200_percent" / "brave"

    # 1. Core app/theme/brave/ assets
    mono_22 = render_monochrome_icon(logo_square, 22)
    p = brave_dir / "product_logo_22_mono.png"
    save_png(mono_22, p)
    written.append(p)

    for sz in (24, 48, 64, 128, 256):
        p = brave_dir / f"product_logo_{sz}.png"
        save_png(render_square_icon(logo_square, sz, padding_ratio=0.07), p)
        written.append(p)

    for ch in ("development", "beta", "dev", "nightly"):
        p = brave_dir / f"product_logo_128_{ch}.png"
        save_png(render_channel_icon(logo_square, 128, ch, font_path), p)
        written.append(p)

    svg_path = brave_dir / "product_logo.svg"
    svg_path.parent.mkdir(parents=True, exist_ok=True)
    svg_path.write_text(PRODUCT_LOGO_SVG, encoding="utf-8")
    written.append(svg_path)

    # 2. Windows ICOs & tiles
    master_stable = render_square_icon(logo_square, 256, padding_ratio=0.06)
    for ico_name in ("brave.ico", "brave_file.ico", "app_list.ico", "app_list_sxs.ico"):
        p = win_dir / ico_name
        save_ico(master_stable, p)
        written.append(p)

    channel_icos = {
        "brave_development.ico": "development",
        "brave_beta.ico": "beta",
        "brave_file_beta.ico": "beta",
        "brave_dev.ico": "dev",
        "brave_file_dev.ico": "dev",
        "brave_canary.ico": "nightly",
        "brave_file_nightly.ico": "nightly",
    }
    for ico_name, ch in channel_icos.items():
        p = win_dir / ico_name
        save_ico(render_channel_icon(logo_square, 256, ch, font_path), p)
        written.append(p)

    # Windows Start Menu tiles
    for tile_name, tile_size in (("Logo.png", 600), ("SmallLogo.png", 176)):
        p = tiles_dir / tile_name
        save_png(render_square_icon(logo_square, tile_size, padding_ratio=0.19), p)
        written.append(p)

    # 3. 100% DPI assets
    for sz in (16, 32):
        p = scale_100 / f"product_logo_{sz}.png"
        save_png(render_square_icon(logo_square, sz, padding_ratio=0.06), p)
        written.append(p)

    for ch in ("development", "beta", "dev", "nightly"):
        p = scale_100 / f"product_logo_32_{ch}.png"
        save_png(render_channel_icon(logo_square, 32, ch, font_path), p)
        written.append(p)

    dark_ink = (17, 24, 39, 255)
    white_ink = (255, 255, 255, 255)

    wordmarks_100 = (
        ("product_logo_name_22.png", 70, 22, dark_ink),
        ("product_logo_name_22_white.png", 70, 22, white_ink),
        ("product_logo_name_48.png", 154, 48, dark_ink),
        ("product_logo_white.png", 184, 58, white_ink),
    )
    for fname, w, h, color in wordmarks_100:
        p = scale_100 / fname
        save_png(render_wordmark(logo_square, w, h, color, font_path), p)
        written.append(p)

    # 4. 200% DPI assets
    for sz in (16, 32):
        p = scale_200 / f"product_logo_{sz}.png"
        save_png(render_square_icon(logo_square, sz * 2, padding_ratio=0.06), p)
        written.append(p)
        for ch in ("development", "beta", "dev", "nightly"):
            cp = scale_200 / f"product_logo_{sz}_{ch}.png"
            save_png(render_channel_icon(logo_square, sz * 2, ch, font_path), cp)
            written.append(cp)

    wordmarks_200 = (
        ("product_logo_name_22.png", 142, 44, dark_ink),
        ("product_logo_name_22_white.png", 142, 44, white_ink),
        ("product_logo_name_48.png", 309, 96, dark_ink),
        ("product_logo_white.png", 368, 114, white_ink),
    )
    for fname, w, h, color in wordmarks_200:
        p = scale_200 / fname
        save_png(render_wordmark(logo_square, w, h, color, font_path), p)
        written.append(p)

    return written


def render_preview_sheet(out_dir: Path, preview_path: Path, font_path: Path) -> None:
    """Create a visual verification contact sheet for generated icons & wordmarks."""
    w, h = 1120, 740
    sheet = Image.new("RGBA", (w, h), (11, 17, 29, 255))
    draw = ImageDraw.Draw(sheet)

    title_font = load_font(font_path, 24)
    sub_font = load_font(font_path, 14)
    label_font = load_font(font_path, 13)

    draw.text((36, 28), "NEXA Kitt Browser — Brave-Core Branding Asset Kit (v1.0.2)", font=title_font, fill=(241, 245, 249, 255))
    draw.text((36, 62), "Generated directly from assets/nexa_logo.png to match brave-core@v1.100.62 exact PNG/ICO dimensions", font=sub_font, fill=(148, 163, 184, 255))

    # Left dark panel: main & channel logos
    draw.rounded_rectangle((36, 102, 560, 404), radius=14, fill=(15, 23, 42, 255), outline=(30, 41, 59, 255), width=2)
    draw.text((54, 118), "Desktop Icons & Release Channels (128x128 / 256x256)", font=sub_font, fill=(203, 213, 225, 255))

    icons_row = [
        ("Stable 128", out_dir / "brave" / "product_logo_128.png"),
        ("Dev Build", out_dir / "brave" / "product_logo_128_development.png"),
        ("Beta", out_dir / "brave" / "product_logo_128_beta.png"),
        ("Dev", out_dir / "brave" / "product_logo_128_dev.png"),
    ]
    for idx, (lbl, path) in enumerate(icons_row):
        im = Image.open(path).convert("RGBA").resize((92, 92), Image.Resampling.LANCZOS)
        x = 58 + idx * 122
        y = 156
        sheet.paste(im, (x, y), im)
        draw.text((x + 8, y + 100), lbl, font=label_font, fill=(226, 232, 240, 255))

    # Nightly + Monochrome + Tile preview inside left card
    nightly = Image.open(out_dir / "brave" / "product_logo_128_nightly.png").convert("RGBA").resize((76, 76), Image.Resampling.LANCZOS)
    sheet.paste(nightly, (64, 294), nightly)
    draw.text((76, 376), "Nightly", font=label_font, fill=(226, 232, 240, 255))

    mono = Image.open(out_dir / "brave" / "product_logo_22_mono.png").convert("RGBA").resize((44, 44), Image.Resampling.NEAREST)
    sheet.paste(mono, (206, 308), mono)
    draw.text((190, 376), "Mono 22px", font=label_font, fill=(226, 232, 240, 255))

    tile = Image.open(out_dir / "brave" / "win" / "tiles" / "SmallLogo.png").convert("RGBA").resize((76, 76), Image.Resampling.LANCZOS)
    draw.rounded_rectangle((318, 290, 404, 374), radius=8, fill=(30, 41, 59, 255))
    sheet.paste(tile, (323, 294), tile)
    draw.text((318, 376), "Win Tile 176", font=label_font, fill=(226, 232, 240, 255))

    ico_preview = Image.open(out_dir / "brave" / "win" / "brave.ico")
    ico_sizes_found = sorted(ico_preview.info.get("sizes", []))
    draw.text((428, 314), f"ICO Frames:\n{len(ico_sizes_found)} sizes\n(16..256px)", font=label_font, fill=(74, 222, 128, 255))

    # Right top light card: dark-ink wordmarks
    draw.rounded_rectangle((584, 102, 1084, 324), radius=14, fill=(248, 250, 252, 255), outline=(226, 232, 240, 255), width=2)
    draw.text((604, 118), "Light Surface Wordmarks (200% & 100% DPI)", font=sub_font, fill=(51, 65, 85, 255))
    wm_light_48 = Image.open(out_dir / "default_200_percent" / "brave" / "product_logo_name_48.png").convert("RGBA")
    sheet.paste(wm_light_48, (608, 162), wm_light_48)
    wm_light_22 = Image.open(out_dir / "default_200_percent" / "brave" / "product_logo_name_22.png").convert("RGBA")
    sheet.paste(wm_light_22, (928, 188), wm_light_22)
    wm_light_100 = Image.open(out_dir / "default_100_percent" / "brave" / "product_logo_name_48.png").convert("RGBA")
    sheet.paste(wm_light_100, (608, 268), wm_light_100)

    # Right bottom dark card: white-ink wordmarks
    draw.rounded_rectangle((584, 344, 1084, 574), radius=14, fill=(15, 23, 42, 255), outline=(34, 197, 94, 120), width=2)
    draw.text((604, 360), "Dark Surface Wordmarks (About / Toolbar White)", font=sub_font, fill=(203, 213, 225, 255))
    wm_white = Image.open(out_dir / "default_200_percent" / "brave" / "product_logo_white.png").convert("RGBA")
    sheet.paste(wm_white, (608, 404), wm_white)
    wm_white_22 = Image.open(out_dir / "default_200_percent" / "brave" / "product_logo_name_22_white.png").convert("RGBA")
    sheet.paste(wm_white_22, (608, 520), wm_white_22)

    # Left bottom card: Large 600px Windows Tile + SVG notice
    draw.rounded_rectangle((36, 424, 560, 670), radius=14, fill=(15, 23, 42, 255), outline=(30, 41, 59, 255), width=2)
    draw.text((54, 440), "Windows Start Tile (600x600) & Small DPI (16px/32px)", font=sub_font, fill=(203, 213, 225, 255))
    big_tile = Image.open(out_dir / "brave" / "win" / "tiles" / "Logo.png").convert("RGBA").resize((172, 172), Image.Resampling.LANCZOS)
    draw.rounded_rectangle((58, 476, 230, 648), radius=12, fill=(22, 32, 52, 255))
    sheet.paste(big_tile, (58, 476), big_tile)

    p16 = Image.open(out_dir / "default_100_percent" / "brave" / "product_logo_16.png").convert("RGBA")
    p32 = Image.open(out_dir / "default_100_percent" / "brave" / "product_logo_32.png").convert("RGBA")
    p48 = Image.open(out_dir / "brave" / "product_logo_48.png").convert("RGBA")
    p64 = Image.open(out_dir / "brave" / "product_logo_64.png").convert("RGBA")
    sheet.paste(p16, (268, 528), p16)
    sheet.paste(p32, (304, 520), p32)
    sheet.paste(p48, (356, 512), p48)
    sheet.paste(p64, (424, 504), p64)
    draw.text((268, 584), "Native 16 / 32 / 48 / 64 px", font=label_font, fill=(148, 163, 184, 255))

    # Footer bar
    draw.line((36, 692, 1084, 692), fill=(30, 41, 59, 255), width=1)
    draw.text((36, 706), "[BANGKIT] Beruang Ecosystem  |  NEXA Kitt Browser Engine Kit", font=label_font, fill=(148, 163, 184, 255))

    preview_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(preview_path, format="PNG")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate NEXA branding assets for brave-core.")
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE, help="Path to source PNG logo")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR, help="Output app/theme directory")
    parser.add_argument("--font", type=Path, default=DEFAULT_FONT_PATH, help="Bold TTF font for wordmarks")
    parser.add_argument("--preview", type=Path, default=None, help="Optional path to save visual contact sheet PNG")
    args = parser.parse_args()

    if not args.source.exists():
        raise SystemExit(f"Source logo not found: {args.source}")

    written = generate_assets(args.source, args.out_dir, args.font)
    print(f"Generated {len(written)} branding assets under {args.out_dir}")

    if args.preview:
        render_preview_sheet(args.out_dir, args.preview, args.font)
        print(f"Saved branding preview contact sheet to {args.preview}")


if __name__ == "__main__":
    main()
