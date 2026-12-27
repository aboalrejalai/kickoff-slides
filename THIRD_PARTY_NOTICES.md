# Third-party notices

Kickoff Slides is MIT-licensed (see `LICENSE`). The parts below keep their own licenses and copyright notices, as those licenses require.

## Components

| Component | Path | License | Copyright |
|---|---|---|---|
| Base runtime and tooling | whole repository | MIT (text below) | 2026 Turki |
| `anatomy` isometric engine | `resources/engine/anatomy/` | MIT (`resources/engine/anatomy/LICENSE`) | 2026 Ryan |
| Layout presets | `resources/layout-presets/` | MIT (`resources/layout-presets/LICENSE`) | 2025 Zara Zhang |
| Twelve compositions based on those presets | `resources/engine/nm-runtime/nm-layout.css` | MIT (`resources/layout-presets/LICENSE`) | 2025 Zara Zhang |
| Temml 0.14.0 (TeX to MathML, optional) | `resources/engine/nm-runtime/vendor/temml.min.js` | MIT (`resources/engine/nm-runtime/vendor/temml.LICENSE.txt`) | 2020 Ron Kok |
| Lucide 0.469.0 icons, portions from Feather | `resources/icons/lucide.json` | ISC, and MIT for the Feather portions (`resources/icons/LICENSE`) | Lucide Contributors; 2013-2022 Cole Bemis |
| PowerPoint export: equation wrapper, Morph markup and right-to-left rules follow PPT Master | `resources/engine/nm-runtime/nm-pptx.js` | MIT (same terms as below) | 2025-2026 Hugo He |
| PowerPoint export: embedded-font slots follow dom-to-pptx | `resources/engine/nm-runtime/nm-pptx.js` | MIT (same terms as below) | 2025 Atharva Dharmendra Jagtap and dom-to-pptx contributors |

GSAP is not bundled; `nm-gsap.js` uses `window.gsap` only if a deck loads it itself.

### MIT license for the base runtime and tooling

```
Copyright (c) 2026 Turki

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fonts (`resources/fonts/`)

License text as stated in each font file's OpenType `name` table.

| Family | Files | License stated in the font |
|---|---|---|
| IBM Plex Sans Arabic | `IBMPlexSansArabic-{Regular,Medium,SemiBold,Bold}.ttf` | SIL Open Font License 1.1, © 2019 IBM Corp. |
| Readex Pro | `ReadexPro-VF.ttf`, `ReadexPro-Bold.ttf` | SIL Open Font License 1.1, © 2019 The Readex Pro Project Authors |
| Cairo | `Cairo-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © Mohamed Gaber / The Cairo Project Authors |
| Alexandria | `Alexandria-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © The Alexandria Project Authors |
| Almarai | `Almarai-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © The Almarai Project Authors |
| Tajawal | `Tajawal-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © Boutros International / The Tajawal Project Authors |
| Noto Sans Arabic | `NotoSansArabic-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © Google LLC / The Noto Project Authors |
| Rubik | `Rubik-{Regular,Bold}.ttf` | SIL Open Font License 1.1, © Philipp Hubert & Sebastian Fischer / The Rubik Project Authors |
| MT Alkhalil (Kufi) | `Alkhalil-Kufi.otf` | "OFL free open source", © Mahbara / MT Type Foundry |
| Setabr Display | `SetabrDisplay-Regular.otf` | Sakk Type Free Font License 1.0 (redistribution of the unmodified files with the license) |
| Qahwa Arabic | `Qahwa-Arabic-Black.otf` | "Completely free, for both personal and commercial use" |
| Zain Rounded | `ZainRounded-VF.ttf` | Free font (no full license text in the file) |
| KOMission | `KOMission-Black.otf` | Designer Ahmed Hafez (no license text in the file) |

Thmanyah and ZIAN fonts are not bundled because their licenses forbid redistribution; `stage-fonts` uses them from the user's own font folders (or `NM_FONTS_DIR`) when present. Decks staged with the user's own fonts contain those files in `assets/fonts/`; do not publish that folder.

## Example images

`examples/brand-guidelines/` shows a fictional brand; its logo was drawn for this repository.

`examples/showcase/assets/img/` images are generated locally and recorded in `credits.json` (CC0).
