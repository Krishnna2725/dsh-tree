# Canopy plugin assets

Web-ready renditions of the maple canopy artwork in this repository, packaged for the DeepSeek Harness plugin. Every file here was generated from the source PNGs in `assets/`; the legacy comparison sets (`rain-legacy`, `snow-legacy`) and the prompt files are intentionally not included.

## Layout

```
assets/plugin/
├── manifest.json
├── README.md
├── back.webp  middle.webp  front.webp  atlas.webp      # base / clear
└── weather/
    ├── rain/   {back,middle,front,atlas,wash}.webp
    ├── snow/   {back,middle,front,atlas}.webp
    ├── dusk/   {back,middle,front,atlas}.webp
    └── night/  {back,middle,front,atlas}.webp
```

## Manifest semantics

`manifest.json` is the single source of truth for paths. All paths are relative to this directory.

- `base` is the clear/day set. There is no separate `weather.clear` entry.
- Every weather set maps `back`, `middle`, `front`, and `atlas`.
- `rain` additionally maps `wash`; `snow`, `dusk`, and `night` do not.
- This follows the preview's layer naming: weather sets use `back`, `middle`, `front`, and `atlas`, and the only watercolor wash plate among the retained source art is `assets/weather/rain/wash.png` (loaded by `scripts/build-preview.mjs` as its shared wash plate). The manifest keeps that plate only under `rain`.
- `rain-legacy` and `snow-legacy` appear nowhere in the manifest or files.

### Dimensions (unchanged from source, no resize or crop)

| Layer | Dimensions |
| --- | --- |
| `back`, `middle`, `front` | 1618 × 972 |
| `atlas` | 1261 × 1247 |
| `weather/rain/wash` | 1280 × 720 |

All 21 files keep an alpha channel.

## Conversion settings

- **Encoder:** Pillow 13.0.0 → libwebp, lossy WebP with alpha (RGBA output).
- **Settings:** `quality=92`, `method=6` (slowest / densest), `alpha_quality=100`, `exact=False`.
- **Unchanged:** source pixel dimensions, pixel alignment, and the alpha plane.
- **Metadata:** none written (no ICC, EXIF, or XMP). Sources carried no colour profile or text metadata.
- `alpha_quality=100` encodes alpha losslessly. Checked against the source: **0 differing alpha pixels** across all 21 files.
- `exact=False` lets the encoder reclaim RGB hidden under fully transparent pixels. This does not change any visible pixel; all PSNR/SSIM checks below composite with the alpha channel over light (`#F6EEE6`) and dark (`#151A24`) backgrounds.

### Quality checks

| Check | Result |
| --- | --- |
| Alpha plane vs source (all 21 files) | identical; 0 changed pixels |
| PSNR vs source, light and dark composites | mean **43.96 dB**, range **36.42 – 51.68 dB** |
| Lowest PSNR | `dusk/middle` — 36.42 dB (dense, high-frequency red/orange detail) |
| SSIM (luminance, light composite) | mean **0.9983**, min **0.9973** (`night/middle`) |
| 100 % crop review | `base/middle`, `dusk/middle`, `snow/middle` compared against source: no visible loss |
| Decode check | Pillow re-opens all 21 as RGBA at the expected size; ffmpeg 9.0.2 decodes all 21 with no errors |
| `sips -g pixelWidth -g pixelHeight -g hasAlpha` | expected dimensions and `hasAlpha: yes` on all 21 |

Tuning was probed at q75 / 82 / 86 / 90 / 92 / 93 / 94 / 95 / 97 / 100 plus lossless WebP. q92 was chosen as the balance point: lossless WebP only reached 67–79 % of the original PNG size (e.g. `base/middle` 995 KB vs 430 KB at q92), while q92 removes about two thirds of the payload with no visible difference in the reviewed crops. Alpha stays lossless at this quality.

## Source → output mapping and sizes

`Cut` is the byte reduction relative to the source PNG. Paths in the Source column are relative to the repository root; Output paths are relative to `assets/plugin/`.

| Set | Layer | Source | Output | Dimensions | Source bytes | Output bytes | Cut |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| base | `back` | `assets/maple-back.png` | `back.webp` | 1618×972 | 687,954 | 220,408 | 68.0% |
| base | `middle` | `assets/maple-middle.png` | `middle.webp` | 1618×972 | 1,265,875 | 429,572 | 66.1% |
| base | `front` | `assets/maple-front.png` | `front.webp` | 1618×972 | 854,569 | 289,878 | 66.1% |
| base | `atlas` | `assets/maple-sprite-atlas.png` | `atlas.webp` | 1261×1247 | 1,110,381 | 423,658 | 61.8% |
| rain | `back` | `assets/weather/rain/back.png` | `weather/rain/back.webp` | 1618×972 | 670,805 | 183,396 | 72.7% |
| rain | `middle` | `assets/weather/rain/middle.png` | `weather/rain/middle.webp` | 1618×972 | 1,340,787 | 395,766 | 70.5% |
| rain | `front` | `assets/weather/rain/front.png` | `weather/rain/front.webp` | 1618×972 | 909,529 | 264,294 | 70.9% |
| rain | `atlas` | `assets/weather/rain/atlas.png` | `weather/rain/atlas.webp` | 1261×1247 | 1,115,299 | 376,086 | 66.3% |
| rain | `wash` | `assets/weather/rain/wash.png` | `weather/rain/wash.webp` | 1280×720 | 752,529 | 238,608 | 68.3% |
| snow | `back` | `assets/weather/snow/back.png` | `weather/snow/back.webp` | 1618×972 | 673,513 | 183,602 | 72.7% |
| snow | `middle` | `assets/weather/snow/middle.png` | `weather/snow/middle.webp` | 1618×972 | 1,349,907 | 394,294 | 70.8% |
| snow | `front` | `assets/weather/snow/front.png` | `weather/snow/front.webp` | 1618×972 | 929,683 | 275,592 | 70.4% |
| snow | `atlas` | `assets/weather/snow/atlas.png` | `weather/snow/atlas.webp` | 1261×1247 | 982,310 | 392,778 | 60.0% |
| dusk | `back` | `assets/weather/dusk/back.png` | `weather/dusk/back.webp` | 1618×972 | 753,288 | 223,128 | 70.4% |
| dusk | `middle` | `assets/weather/dusk/middle.png` | `weather/dusk/middle.webp` | 1618×972 | 1,392,612 | 428,452 | 69.2% |
| dusk | `front` | `assets/weather/dusk/front.png` | `weather/dusk/front.webp` | 1618×972 | 991,769 | 319,136 | 67.8% |
| dusk | `atlas` | `assets/weather/dusk/atlas.png` | `weather/dusk/atlas.webp` | 1261×1247 | 1,045,354 | 464,192 | 55.6% |
| night | `back` | `assets/weather/night/back.png` | `weather/night/back.webp` | 1618×972 | 807,405 | 223,426 | 72.3% |
| night | `middle` | `assets/weather/night/middle.png` | `weather/night/middle.webp` | 1618×972 | 1,449,846 | 398,158 | 72.5% |
| night | `front` | `assets/weather/night/front.png` | `weather/night/front.webp` | 1618×972 | 989,480 | 288,504 | 70.8% |
| night | `atlas` | `assets/weather/night/atlas.png` | `weather/night/atlas.webp` | 1261×1247 | 1,238,388 | 620,888 | 49.9% |

## Totals

The before/after figures cover the 21 image files (no legacy sets, no prompt docs):

| Set | Files | Source bytes | Output bytes | Reduction |
| --- | ---: | ---: | ---: | ---: |
| base (clear) | 4 | 3,918,779 | 1,363,516 | 65.2% |
| rain | 5 | 4,788,949 | 1,458,150 | 69.6% |
| snow | 4 | 3,935,413 | 1,246,266 | 68.3% |
| dusk | 4 | 4,183,023 | 1,434,908 | 65.7% |
| night | 4 | 4,485,119 | 1,530,976 | 65.9% |
| **Total** | **21** | **21,311,283** | **7,033,816** | **67.0%** |

- Before: **21,311,283 bytes** (20.32 MiB). After: **7,033,816 bytes** (6.71 MiB).
- Saved: **14,277,467 bytes** (67.0 %); the payload is **3.03× smaller**.
- `manifest.json` and this README add only a few kilobytes on top of the image payload.

## Icon

`icon.svg` lives at the repository root (`../../icon.svg` from this directory). It is a self-authored vector maple-leaf emblem:

- `viewBox="0 0 256 256"`, `width="256"`, `height="256"`, transparent background; **2,304 bytes** (limit 256 KiB).
- Hand-built seven-lobed leaf path, stem, and clipped veins.
- Warm autumn gradient (`#FFD36A → #FFA33C → #E4452B → #B51E38`, amber → crimson) with a wine outer keyline (`#5E1520`) for light surfaces and a cream inner keyline (`#FFEBC9`) for dark surfaces.
- Contains only `svg`, `defs`, `linearGradient`, `stop`, `clipPath`, `g`, `path`, `title`, `desc`. No scripts, `<style>`, bitmaps, `href`, or data URIs.
- Rendered with `rsvg-convert 2.62.4`: corners alpha 0, interior alpha 255; previewed over `#F6EEE6`, `#8B8B8B`, and `#151A24` at 512, 256, 64, 48, 32, 24, and 16 px.

## Reproduce

```python
from PIL import Image

Image.open(src).convert("RGBA").save(
    dst, "WEBP", quality=92, method=6,
    alpha_quality=100, exact=False,
)
```

No existing source, asset, preview, or build files were modified to produce this package.
