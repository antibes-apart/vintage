#!/usr/bin/env python3
"""Optimize a SHA-pinned, rights-cleared first-party JPEG in an isolated output folder."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import warnings

try:
    from PIL import Image, ImageOps
except ImportError as exc:
    raise SystemExit("Pillow unavailable; no variant generated. Do not fetch or install a dependency.") from exc

ASSET = re.compile(r"/(?:items|selection)/[a-z0-9][a-z0-9-]{0,180}/(?:[0-9]{1,3}|cover)\.jpe?g")
SHA = re.compile(r"[a-f0-9]{64}")


def digest(content):
    return hashlib.sha256(content).hexdigest()


def optimize(source_root, output_root, policy, source, owner_id):
    """Emit verified local preview variants. Caller still checks live URL before site integration."""
    if not ASSET.fullmatch(source):
        raise ValueError("Only first-party JPEG item/selection source paths are accepted")
    entry = policy.get("assets", {}).get(source)
    if not isinstance(entry, dict) or entry.get("ownerId") != owner_id or not owner_id or entry.get("rights") != "cleared":
        raise ValueError("No matching owner and rights decision")
    if entry.get("verified") is False or not SHA.fullmatch(entry.get("sha256") or ""):
        raise ValueError("Source must be pinned in the allowlist")
    root = Path(source_root).resolve(strict=True)
    src = root / source.lstrip("/")
    if src.resolve(strict=True) != src or not src.is_file():
        raise ValueError("Source is not a direct verified file")
    dest = Path(output_root).resolve()
    if dest == root or dest.is_relative_to(root):
        raise ValueError("Write only to a separate private preview directory")
    content = src.read_bytes()
    if digest(content) != entry["sha256"]:
        raise ValueError("Source hash does not match the allowlist")
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(content)) as original:
            if original.format != "JPEG":
                raise ValueError("Pinned asset did not decode as JPEG")
            im = ImageOps.exif_transpose(original).convert("RGB")
    if (im.width, im.height) != (entry.get("width"), entry.get("height")):
        raise ValueError("Source dimensions do not match the allowlist")
    candidates = []
    for width in (480, 800):
        if width >= im.width:
            continue
        height = max(1, round(width * im.height / im.width))
        resized = im.resize((width, height), Image.Resampling.LANCZOS)
        encoded = io.BytesIO()
        clean = Image.new("RGB", resized.size)
        clean.paste(resized)
        clean.save(encoded, format="WEBP", quality=78, method=4)
        buf = encoded.getvalue()
        if len(buf) >= len(content):
            continue
        filename = f"{src.stem}-{width}.webp"
        loc = dest / Path(source.lstrip("/")).parent / filename
        loc.parent.mkdir(parents=True, exist_ok=True)
        if loc.resolve() != loc or loc.parent.resolve() != loc.parent:
            raise ValueError("Output cannot resolve through a symlink")
        try:
            with loc.open("xb") as file:
                file.write(buf)
        except FileExistsError:
            if not loc.is_file() or loc.read_bytes() != buf:
                raise ValueError("A different variant already exists; refusing to overwrite") from None
        candidates.append({"path": f"{source[:source.rfind('/')]}/{filename}", "width": width, "height": height,
                           "bytes": len(buf), "sha256": digest(buf), "verified": True})
    return {"sourcePath": source, "sourceSha256": entry["sha256"], "ownerId": owner_id, "scope": "private preview files only",
            "sourceBytes": len(content), "variants": candidates}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ["source-root", "output-root", "policy", "source", "owner-id"]:
        parser.add_argument("--"+key, required=True)
    a = parser.parse_args()
    try:
        report = optimize(a.source_root, a.output_root, json.loads(Path(a.policy).read_text()), a.source, a.owner_id)
    except (OSError, ValueError, TypeError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        print(f"Skipped optimization: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
