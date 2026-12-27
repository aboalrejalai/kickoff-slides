# Changelog

All notable changes to Kickoff Slides, newest first. Every set of changes raises the last number in `README.md`, `SKILL.md`, `editor/package.json`, `VERSION` in `editor/src/cli/nm-studio.ts` (then rebuild the bundle), the version test in `editor/test/cli/cli.test.ts` and this file, in the same commit.

## Release index

| Version | Date | Highlights |
| :--- | :--- | :--- |
| [0.0.10](#0010) | 2026-12-27 | OCR-clear Arabic fonts with original English names, and font persistence across PDF and PowerPoint exports. |
| [0.0.9](#009) | 2026-12-20 | The language button is an icon only. |
| [0.0.8](#008) | 2026-12-20 | Language button in the control bar for decks in two languages. |
| [0.0.7](#007) | 2026-12-13 | Brand guidelines: 50 slide types, HTML, PDF and PowerPoint. |
| [0.0.6](#006) | 2026-12-13 | Control bar fits phones with any system font. |
| [0.0.5](#005) | 2026-12-13 | PowerPoint button in every deck, author links, bar on small screens. |
| [0.0.4](#004) | 2026-12-13 | Editable PowerPoint, A4 exams, any page size. |
| [0.0.3](#003) | 2026-12-09 | English documentation, cleaned notices. |
| [0.0.2](#002) | 2026-12-09 | Save PDF button and P key in every deck. |
| [0.0.1](#001) | 2026-12-06 | First release. |

## 0.0.10

- Bundled seven classic, executive, OCR-clear SIL OFL Arabic TrueType families (`IBM Plex Sans Arabic Bold`, `Readex Pro Bold`, `Cairo`, `Alexandria`, `Almarai`, `Tajawal`, `Noto Sans Arabic`, `Rubik`) with dedicated Regular and Bold static TTF weights so PDFs, PowerPoint slides and AI screening pipelines read every heading cleanly.
- The font switcher in the control bar always displays each typeface's original English name (`Readex Pro + IBM Plex`, `IBM Plex Sans Arabic`, `Cairo`, `Alexandria + IBM Plex`, `Almarai`, `Tajawal`, `Noto Sans Arabic`, `Rubik + IBM Plex`, etc.) so fonts are easy to tell apart.
- Switching fonts in the browser now invalidates the cached PDF snapshot, forwards `?nm-font=<class>` into `?nm-print` so Save PDF prints the chosen font, initializes the switcher label from the active `font-mode-*` class, and fixes `nm-pptx.js` weight-range matching (`100 600`, `600 900`, `700 900`) and theme `majorFont`/`minorFont` so PowerPoint downloads embed and use the switched font.

## 0.0.9

- The language button shows only the translate icon. The name of the other language is its tooltip and its label for screen readers.

## 0.0.8

- Decks in more than one language: mark each text with `data-l="ar"` or `data-l="en"` and the engine shows one language, sets the direction and the titles, and adds a translate button to the control bar, between edit and full screen. The **L** key does the same, and `?lang=en` opens a language directly. The button keeps the current slide and step; a deck in one language has no button.
- The one-click PDF inside a finished file belongs to the deck's main language; in another language the button prints the page that is open.

## 0.0.7

- Brand guidelines: `scripts/guidelines.py` turns one `brand.json` (logo, colours, font, texts) into a complete guide as HTML, PDF and editable PowerPoint, in Arabic or English, in three looks.
- 50 slide types in eight chapters, each documented with what is on it, why it exists, what to write and when to leave it out (`references/guideline-slides.md`).
- Patterns, graphic elements and mock-ups are drawn from the brand's own mark. Contrast is measured with WCAG 2.2.
- A complete example for a fictional brand, with its finished PDF (`examples/brand-guidelines/`).
- PowerPoint: drawings inside a box that hides its overflow are now cut at the box edge instead of spilling out.
- `build.py --pdf FILE` also saves the PDF on disk.
- The deck check no longer reports false overlaps for fonts with very tall lines.

## 0.0.6

- The control bar fits phones also when the system font is wider. The edit button is hidden there; the **E** key still works.

## 0.0.5

- The PowerPoint download button, with a download icon, is in the control bar of every deck, not only of files finished with `build.py`.
- When a deck links its pictures from a folder and the browser cannot read them, the page now says the PowerPoint file is missing pictures instead of staying silent.
- Two author links next to the help button: LinkedIn and website. They are not on slides, in the PDF or in PowerPoint; `<meta name="nm-credits" content="off">` removes them.
- The control bar fits narrow windows and phones.

## 0.0.4

- PowerPoint button: downloads an editable file from the open page, with text, tables, shapes and equations as real objects, embedded fonts and Morph. Each spotlight, pin or detail step becomes its own slide.
- Exams and worksheets: photos or text become print-ready A4 pages with real math and vector figures (`references/exams.md`).
- Page sizes: A4 portrait, A4 landscape, and any size in pixels (story, square, 4:3), on screen, in the PDF and in PowerPoint. The Studio editor follows the page size too.
- `scripts/build.py`: finishes a deck or exam as one offline file with both downloads inside; `--pack` does it for an existing deck without changing it.
- Save PDF downloads the ready file in one click when the deck was finished with `build.py`, and prints the live page after an edit.

## 0.0.3

- README, CHANGELOG and project notes rewritten in English.
- `THIRD_PARTY_NOTICES.md` lists only the bundled fonts and components with their licenses.
- The figure gallery publishing script was removed from `anatomy`.
- Temporary style previews now live in `.kickoff-previews/`.

## 0.0.2

- Runtime: a Save PDF button in the control bar and the **P** key. It opens print mode (all slides, all steps revealed, one 1920x1080 page per slide), waits for fonts, opens the print dialog, and returns to the slide afterwards. Listed in the `?` help.
- Print keeps backgrounds and colours (`print-color-adjust: exact`).

## 0.0.1

- First release of Kickoff Slides: motion runtime, `anatomy` figure engine, layout presets, fonts, deck helper, Kickoff Slides Studio editor, tests, showcase and evals.
