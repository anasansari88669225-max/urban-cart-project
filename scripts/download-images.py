#!/usr/bin/env python3
"""Download the image-search results and optimize them into client assets.

Products  -> client/public/images/products/{slug}-{1,2,3}.jpg  (max 1000px)
Categories-> client/public/images/categories/{slug}.jpg        (max 900px)
Hero      -> client/public/images/hero/main.jpg + about.jpg    (max 1400px)

Every product gets exactly 3 images (duplicated from its best image if the
search returned fewer usable results) because the seed script registers 3.
"""
import json
import sys
import time
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path('/home/z/my-project')
CACHE = ROOT / '.imagecache'
OUT_PRODUCTS = ROOT / 'client/public/images/products'
OUT_CATEGORIES = ROOT / 'client/public/images/categories'
OUT_HERO = ROOT / 'client/public/images/hero'

MAX_DOWNLOAD = 15 * 1024 * 1024
UA = 'UrbanCartDemo/1.0 (image asset pipeline)'


def fetch(url: str) -> bytes:
    req = Request(url, headers={'User-Agent': UA})
    with urlopen(req, timeout=40) as response:
        data = response.read(MAX_DOWNLOAD + 1)
        if len(data) > MAX_DOWNLOAD:
            raise ValueError('image too large')
        return data


def optimize(data: bytes, max_side: int, out: Path, quality: int = 82) -> tuple[int, int]:
    img = Image.open(BytesIO(data))
    img = img.convert('RGB')
    img.thumbnail((max_side, max_side), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, 'JPEG', quality=quality, optimize=True, progressive=True)
    return img.size


def load_results(key: str) -> list[dict]:
    path = CACHE / f'{key}.json'
    if not path.exists():
        return []
    raw = json.loads(path.read_text())
    results = raw.get('results', [])
    # Prefer results with a usable http(s) URL.
    return [r for r in results if str(r.get('original_url', '')).startswith('http')]


def process(key: str, wanted: int, out_dir: Path, base: str, max_side: int) -> list[str]:
    """Download up to `wanted` images for a key, saving as {base}-{n}.jpg."""
    results = load_results(key)
    written: list[str] = []
    for result in results:
        if len(written) >= wanted:
            break
        url = result['original_url']
        try:
            data = fetch(url)
            n = len(written) + 1
            out = out_dir / f'{base}-{n}.jpg'
            if out.exists():
                written.append(str(out))
                continue
            size = optimize(data, max_side, out)
            written.append(str(out))
            print(f'  {base}-{n}.jpg  {size[0]}x{size[1]}')
        except Exception as exc:  # noqa: BLE001 — any bad URL just moves on
            print(f'  skip {url[:70]} ({type(exc).__name__}: {exc})')
            time.sleep(0.2)
    return written


def duplicate_to_fill(written: list[str], wanted: int, out_dir: Path, base: str) -> list[str]:
    """Ensure exactly `wanted` files by duplicating the best image."""
    while 0 < len(written) < wanted:
        n = len(written) + 1
        src = Path(written[0])
        dst = out_dir / f'{base}-{n}.jpg'
        if not dst.exists():
            dst.write_bytes(src.read_bytes())
        written.append(str(dst))
        print(f'  {base}-{n}.jpg  (copy of best image)')
    return written


def main() -> int:
    # Discover product keys from the cache dir itself (catalog.ts is TS).
    product_keys = sorted(p.stem for p in (CACHE / 'products').glob('*.json'))
    category_keys = sorted(p.stem for p in (CACHE / 'categories').glob('*.json'))

    print(f'Products: {len(product_keys)}, categories: {len(category_keys)}')

    failures = []
    for slug in product_keys:
        print(f'[{slug}]')
        written = process(f'products/{slug}', 3, OUT_PRODUCTS, slug, 1000)
        if len(written) == 0:
            failures.append(slug)
            continue
        duplicate_to_fill(written, 3, OUT_PRODUCTS, slug)

    for slug in category_keys:
        print(f'[category: {slug}]')
        written = process(f'categories/{slug}', 1, OUT_CATEGORIES, slug, 900)
        if len(written) == 0:
            failures.append(f'category/{slug}')

    for hero, out_name in [('hero/main', 'main'), ('hero/about', 'about')]:
        print(f'[{hero}]')
        written = process(hero, 1, OUT_HERO, out_name, 1400)
        if len(written) == 0:
            failures.append(hero)

    product_count = len(list(OUT_PRODUCTS.glob('*.jpg'))) if OUT_PRODUCTS.exists() else 0
    category_count = len(list(OUT_CATEGORIES.glob('*.jpg'))) if OUT_CATEGORIES.exists() else 0
    hero_count = len(list(OUT_HERO.glob('*.jpg'))) if OUT_HERO.exists() else 0

    print()
    print(f'product images : {product_count}')
    print(f'category images: {category_count}')
    print(f'hero images    : {hero_count}')
    if failures:
        print('FAILURES:', ', '.join(failures))
        return 1
    print('IMAGE PIPELINE OK')
    return 0


if __name__ == '__main__':
    sys.exit(main())
