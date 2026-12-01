# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 Lucas Nunes Costa
"""Draws the icons and builds the store package. Usage: python loja/build.py"""
import json
import zipfile
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
EXT = ROOT / 'extensao'


def icon(size):
    """A speech bubble holding a small checkered board."""
    s = 1024
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    blue, white, gold = (20, 40, 90, 255), (255, 255, 255, 255), (255, 190, 40, 255)
    d.rounded_rectangle((32, 32, s - 32, s - 32), 200, fill=blue)
    d.polygon([(290, 720), (290, 900), (480, 720)], fill=white)
    d.rounded_rectangle((150, 150, 874, 750), 110, fill=white)
    q, x0, y0 = 160, 272, 210
    for r in range(3):
        for c in range(3):
            if (r + c) % 2 == 0:
                d.rectangle((x0 + c * q, y0 + r * q, x0 + (c + 1) * q, y0 + (r + 1) * q), fill=gold if r == c == 1 else blue)
    return im.resize((size, size), Image.LANCZOS)


def main():
    (EXT / 'icons').mkdir(exist_ok=True)
    for size in (16, 48, 128):
        icon(size).save(EXT / 'icons' / f'{size}.png')
    (ROOT / 'dist').mkdir(exist_ok=True)
    icon(300).save(ROOT / 'dist' / 'edge-logo-300.png')
    version = json.loads((EXT / 'manifest.json').read_text(encoding='utf-8'))['version']
    out = ROOT / 'dist' / f'chess-com-access-{version}.zip'
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(p for p in EXT.rglob('*') if p.is_file()):
            z.write(f, f.relative_to(EXT).as_posix())
        z.write(ROOT / 'LICENSE', 'LICENSE')
    print(out)


if __name__ == '__main__':
    main()
