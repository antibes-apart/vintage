#!/usr/bin/env python3
"""Refresh the opt-in grid thumbnails after npm run build:app. Requires Pillow."""
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
WIDTHS = (480, 768)


class CousancesCards(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.ids = set()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'div':
            if self.depth or attrs.get('data-list') == 'category:vintage-cousances':
                self.depth += 1
        if tag == 'a' and self.depth and attrs.get('data-item-id'):
            self.ids.add(attrs['data-item-id'])

    def handle_endtag(self, tag):
        if tag == 'div' and self.depth:
            self.depth -= 1


def main():
    cards = CousancesCards()
    cards.feed((ROOT / "fr/shop/vintage-cousances.html").read_text(encoding="utf-8"))
    catalog = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    rows = {}
    for item in catalog["items"]:
        ident = item["id"]
        cover = item.get("cover", "")
        if ident not in cards.ids or not re.fullmatch(r"[a-z0-9-]+", ident):
            continue
        if cover not in (f"items/{ident}/cover.jpg", f"items/{ident}/cover.jpeg"):
            continue
        source = ROOT / cover
        with Image.open(source) as image:
            photo = ImageOps.exif_transpose(image).convert("RGB")
            row = {"sourceSha256": sha256(source.read_bytes()).hexdigest(), "widths": []}
            for width in WIDTHS:
                if width > photo.width:
                    continue
                height = max(1, round(photo.height * width / photo.width))
                resized = photo.resize((width, height), Image.Resampling.LANCZOS)
                target = source.parent / "thumbs" / f"cover-{width}.webp"
                target.parent.mkdir(exist_ok=True)
                resized.save(target, "WEBP", quality=82, method=6, icc_profile=photo.info.get("icc_profile"))
                row["widths"].append(width)
            if row["widths"]:
                rows[cover] = row
    manifest = ROOT / "scripts/images/cousances-thumbnails.json"
    manifest.write_text(json.dumps(rows, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{len(rows)} covers with {sum(len(row['widths']) for row in rows.values())} variants")


if __name__ == "__main__":
    main()
