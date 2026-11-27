#!/usr/bin/env python3
"""Download active personnel portraits from Supabase and optimize them into local WebPs."""
import argparse
import io
import json
import os
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps

SUPABASE_URL = "https://ufsqavndpjphowuacxfi.supabase.co/rest/v1/personnel?select=id,image_url&is_active=eq.true"
API_KEY = "sb_publishable_bi6FJMmLsPv85TEnpRwp6Q_uRH9I4JP"
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "images" / "faculty"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-download existing WebPs")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(SUPABASE_URL, headers={"apikey": API_KEY})
    with urllib.request.urlopen(req, timeout=30) as resp:
        personnel = json.loads(resp.read().decode("utf-8"))

    saved = 0
    skipped = 0
    total_bytes = 0

    for person in personnel:
        pid = str(person.get("id", "")).strip()
        url = str(person.get("image_url") or "").strip()
        if not pid or not (url.startswith("http://") or url.startswith("https://")):
            continue

        out_path = OUT_DIR / f"{pid}.webp"
        if out_path.exists() and out_path.stat().st_size > 0 and not args.force:
            skipped += 1
            total_bytes += out_path.stat().st_size
            continue

        parsed = urllib.parse.urlsplit(url)
        encoded_path = urllib.parse.quote(parsed.path, safe="/%")
        safe_url = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, encoded_path, parsed.query, parsed.fragment))

        img_req = urllib.request.Request(safe_url, headers={"User-Agent": "SomkidvittayaBuildOptimizer/1.0"})
        with urllib.request.urlopen(img_req, timeout=60) as img_resp:
            raw = img_resp.read()

        with Image.open(io.BytesIO(raw)) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            im.thumbnail((600, 750), Image.Resampling.LANCZOS)
            im.save(out_path, format="WEBP", quality=82, method=6)

        size = out_path.stat().st_size
        total_bytes += size
        saved += 1

    mib = total_bytes / (1024 * 1024)
    kib = total_bytes / 1024
    print(f"Faculty optimization complete: fetched={len(personnel)}, newly_saved={saved}, skipped={skipped}, total_size={kib:.1f} KiB ({mib:.2f} MiB)")


if __name__ == "__main__":
    main()
