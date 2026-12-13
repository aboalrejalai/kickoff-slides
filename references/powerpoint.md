# PowerPoint: what the button writes

`NM.pptx` (`resources/engine/nm-runtime/nm-pptx.js`) runs in the page. It copies each slide or A4 page
off screen with every step shown, measures it, and writes PowerPoint objects. It is built at click time, so
edits made in the page are in the file. `build.py --pptx out.pptx` saves the same file for checking.

| In the page | In PowerPoint |
|---|---|
| Text block | Text box (or a shape with its text inside, when it has a background or border) |
| First `h1`/`h2` | The slide's title placeholder |
| `<math>`, `.seg` inside a sentence | An equation that can be edited; a plain-text fallback for apps without Office Math |
| `<svg>` | Vector shapes, grouped; text stays text |
| `<table>` | A table, merged cells included, columns in their visual order |
| `<img>` | A picture, cropped (not cut) to what `object-fit` shows |
| `data-morph` shared with the previous slide | Morph transition; otherwise Fade |
| `data-step` | Appears on click, with Fade |
| Spotlight, pins, detail panel, lens (`data-act`) | A slide of its own after the slide it belongs to, joined by Morph, so the content behind the act is kept and can be edited. The deck gets more slides than the page has |
| `nm-diagram` | Shapes, lines and labels at rest |
| `<meta name="nm-pptx-theme" content="dk2=067475, accent1=...">` | The theme colours; a matching colour follows the theme |
| Fonts embedded by `build.py` | Embedded in the file (regular, medium, bold) |

A drawing that runs past a box with hidden overflow is cut at the box edge; text inside it is not.

Not exported: `<canvas>`, `<video>`, `<iframe>`, `<use>`, CSS background pictures, filters (the blur behind a
spotlight becomes plain dimming), and the camera move of `zoom`. `NM.pptx.warnings` and `build.py --pptx` name what was left out. Charts from `nm-diagram`
arrive as shapes, not as PowerPoint charts with a data sheet. `data-pptx="skip"` leaves an element out.

Check before delivering: compare the file with the page, question by question. Look at roots and fractions that
stand alone, the order of left-to-right parts (`AB ≅ CD`), and full stops next to numbers.
PDF stays the version to print; text may wrap slightly differently in PowerPoint.

## A deck that was made with a linked engine

`build.py deck/index.html --pack out.html --pptx check.pptx` writes the deck as one new file on the current
engine, with the PDF and PowerPoint buttons. The original stays as it is. Fonts that are WOFF2 are embedded
only when the Python that runs it has `fonttools` and `brotli`; otherwise the script prints a note.

The button is in every deck. A deck opened from disk that still links its pictures cannot read them, so the file comes without them and the page says so; pack the deck to get them all.

## Page sizes

`<meta name="nm-stage">` sets the page for the screen, the PDF and PowerPoint: `A4`, `A4 landscape`, or any
`WxH` in pixels, such as `1920x1080`, `1080x1920` (story), `1080x1080` (square) and `1440x1080` (4:3).
