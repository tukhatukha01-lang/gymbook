"""Генерация иконок GymBook: 512, 192 и maskable 512.

Дизайн: диагональный градиент accent → accent-2, белая solid-гантель по центру.
Maskable — полноэкранный градиент с глифом внутри safe zone (80%).
Запуск: python scripts/make-icons.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app-public" / "icons"

ACCENT = (0, 113, 227)
ACCENT2 = (41, 151, 255)
DEEP = (94, 92, 230)  # indigo на дальнем углу — глубина без «шума»


def gradient(size: int) -> Image.Image:
    """Диагональный трёхцветный градиент accent → accent-2 → indigo."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            if t < 0.55:
                k = t / 0.55
                c0, c1 = ACCENT, ACCENT2
            else:
                k = (t - 0.55) / 0.45
                c0, c1 = ACCENT2, DEEP
            px[x, y] = tuple(round(c0[i] + (c1[i] - c0[i]) * k) for i in range(3))
    return img


def draw_dumbbell(draw: ImageDraw.ImageDraw, size: int, scale: float = 1.0) -> None:
    """Solid-гантель: гриф + два блина с каждой стороны, скругления."""
    s = size * scale
    cx, cy = size / 2, size / 2
    bar_h = s * 0.085
    bar_w = s * 0.46

    def rrect(x, y, w, h, r):
        draw.rounded_rectangle([x, y, x + w, y + h], radius=r, fill=(255, 255, 255))

    # гриф
    rrect(cx - bar_w / 2, cy - bar_h / 2, bar_w, bar_h, bar_h / 2)
    # внутренние блины
    w_in = s * 0.085
    h_in = s * 0.26
    for sign in (-1, 1):
        x = cx + sign * (bar_w / 2) - (w_in if sign > 0 else 0)
        rrect(x, cy - h_in / 2, w_in, h_in, w_in * 0.35)
    # внешние блины
    w_out = s * 0.075
    h_out = s * 0.4
    gap = s * 0.012
    for sign in (-1, 1):
        x = cx + sign * (bar_w / 2 + w_in + gap) - (w_out if sign > 0 else 0)
        rrect(x, cy - h_out / 2, w_out, h_out, w_out * 0.32)


def rounded(img: Image.Image, radius_ratio: float = 0.225) -> Image.Image:
    size = img.size[0]
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    master = 1024

    base = gradient(master)
    draw_dumbbell(ImageDraw.Draw(base), master, scale=1.0)

    # обычные иконки — скруглённый квадрат
    icon = rounded(base)
    icon.resize((512, 512), Image.LANCZOS).save(OUT / "icon-512.png", optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(OUT / "icon-192.png", optimize=True)

    # maskable — полный кадр, глиф меньше (safe zone), без прозрачных углов
    maskable = gradient(master)
    draw_dumbbell(ImageDraw.Draw(maskable), master, scale=0.74)
    maskable.resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png", optimize=True)

    print("icons:", ", ".join(f"{p.name}={p.stat().st_size}b" for p in sorted(OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
