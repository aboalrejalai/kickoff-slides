# Exams, worksheets and quizzes on A4

Follow this file when the user wants something printed for students: an exam, quiz, worksheet, homework or
answer key. It turns photos, scans or text into one HTML file that looks professionally typeset: A4 pages,
black and white, IBM Plex Sans Arabic, a border around each page, equations as real math, figures as vector
drawings. It runs on the same engine as the slides, so each A4 page is a slide: the teacher turns pages with
the arrows, edits text in place, and saves the PDF or an editable PowerPoint from one control bar.

`<SKILL_DIR>` is the folder with `SKILL.md`. Reference files named here are next to this one. The phases,
style previews and gates of the slides workflow do not apply to exams.

The stage is `<meta name="nm-stage" content="A4">`, or `A4 landscape` for a wide page. Show an exam or its
solution on the board only when the user asks to present it: that is a slides job (`SKILL.md`).

## What to deliver

- **One file**: `<name>.html`, next to the source or in the user's project folder (default
  `exam.html`; use a clearer name if the user gave a subject or title). Fonts, the engine
  and the PDF are embedded in it, so it works on any machine, offline.
- **No separate PDF file.** "حفظ PDF" in the control bar downloads it. `build.py` renders
  the PDF only to embed it and leaves nothing else on disk.
- **No separate PowerPoint file either.** "PowerPoint" in the control bar writes it from the
  open page, edits included: text, tables, figures and equations stay editable
  (`powerpoint.md`). PDF is the version to print.
- The control bar comes from the engine and stays visible under the page: previous, next,
  enlarge, حفظ PDF, PowerPoint, all pages, edit text, full screen, shortcuts. Never add a toolbar,
  buttons or scripts of your own.
- A short message listing anything in the source that needs the teacher's attention
  (see "Report" below).

## Workflow

### 1. Read the photos

Read every image before writing anything. Work one question at a time and record:
number, stem, each option with its label, and whether a figure belongs to it.

Handwriting is where errors come from, so:

- Read each number and sign twice. Common confusions: `1`/`7`, `2`/`z`, `5`/`s`,
  `-` versus a stray pen mark, `٤`/`٣`, `٥`/`0`, a decimal point versus a speck.
- Scribbled-out marks are deletions. Read what the teacher wrote next to them.
- Sanity-check with the math, but only to catch your own misreadings. If options
  read `√10, √37, 25, 5` and the points give distance 5, your reading is probably
  right. If the math says the source itself is wrong, keep the source and report it.
- Where a character is truly unreadable, do not guess silently. Pick the most likely
  reading and list it in the report.

Keep the teacher's wording. Fix nothing silently. Things worth reporting rather than
"fixing": a missing question number, two identical options, an answer that is not
among the options, a grammar slip. Small normalizations are fine and should be
mentioned in one line: mixed option labels (a, ب, ج, د) become one consistent set.

Read `figures.md` before describing any figure. It explains how to read
a hand-drawn figure (especially which angle a label belongs to) and how to redraw it.

### 2. Write the HTML

Copy `<SKILL_DIR>/assets/template.html` to the output path and replace the sample page with the
exam. Keep its structure: one `<section class="slide">` per A4 page inside
`main.deck-stage`. Write no JavaScript; the engine does everything. `assets/example-exam.html` is a complete 17-question exam built with this
skill; read it for working patterns of every component (sections with a shared
figure, per-question figures, fractions, roots, open-answer questions).

- `components.md`: the HTML for sections, questions, options, blanks,
  and every math construct, plus the right-to-left rules that keep `∠1` and `−3`
  from flipping.
- `figures.md`: SVG recipes and the geometry for computing coordinates.
- Statistics or data questions can use the engine's charts and tables
  (`diagrams.md`, `tables-and-equations.md`). Their default sizes
  are for a 1920 px slide, so set the box width and height in mm and check the screenshot.

Rules that came from the teacher this skill was built for:

- **Black and white only.** No color, no shading, no decoration.
- **One student line, nothing else added.** The first page starts with the
  `.student` line from the template (الاسم on the right, الصف on the left, on one
  line) so students can write their name and class. Beyond that, add nothing that
  is not in the source: no school header, marks, instructions or logos unless the
  user asks. The teacher prints exactly this.
- **Font is IBM Plex Sans Arabic** for all Arabic text. `build.py` embeds it from
  `assets/fonts/`; never link to a font CDN, the file must work offline.
- **Math uses Latin letters and Western digits** (x, y, 30°), set in the math font,
  as in the Saudi curriculum textbooks.
- **Number questions the way the source does.** If a number is missing (8 then 10),
  keep the source numbers and report the gap; renumber when the user says so.
  When a question is added or removed later, renumber everything after it.

### 3. Paginate

Each `.slide` is a fixed A4 sheet, so content does not flow to the next page by
itself. Decide which questions go on which page (following the source's page breaks
is a good default) and add one `<section class="slide">` per sheet. Page numbers fill in
automatically. Leave working space under open-answer questions (`.answer-space`).

### 4. Build and check

```bash
python3 <SKILL_DIR>/scripts/build.py <path>/exam.html --shots <scratch-dir>/shots
```

This embeds the fonts and the engine, checks the layout, embeds the PDF behind the
button and writes one PNG per page. It prints `layout check: OK` or names the pages where
content is clipped or spills outside the frame. Fix those (move a question to
another page, switch an option row to `.opts.two`, shrink a figure's `width`) and
build again. Never deliver a file whose build reported a problem.

Then **look at every screenshot next to the source photos**, question by question:

- every number, sign, letter and option label matches the source;
- every figure has the same shape, the same labels, and each label sits in the same
  region as in the source (above/below which line, left/right of which line);
- nothing overlaps, and no label touches a line;
- no full stop sits against a number it could be read into (`.9 cm`): in right-to-left
  text a stop after `9 cm` lands on its left, so give it `margin-inline-start:4mm`.

Solve every question yourself before delivering. It catches misread digits, and the
short answer list goes to the teacher in chat, never into the exam file.

If the user wants PowerPoint, add `--pptx <scratch-dir>/check.pptx` and compare that file too.

A build that passes says the layout is sound. Only this comparison says the exam is
correct. Fix and rebuild until both hold.

### 5. Report

Tell the user, in their language and briefly: where the file is, that the button
saves the PDF, and the list of things that need their eye (gaps in numbering,
duplicate or suspicious options, unreadable characters and the reading chosen,
anything normalized, any figure where you had to interpret the drawing).

## Editing an exam later

The built file ends with a large generated block (fonts, engine and PDF):

```
<!-- BUILD:BEGIN generated by scripts/build.py. Never read or edit below this line. -->
```

Everything editable is above that marker. Find its line with
`grep -n "BUILD:BEGIN" exam.html` and read only the lines above it; reading the
block floods the context with over a megabyte. Make the edit, then run `build.py`
again, because the embedded PDF is a snapshot.

The teacher can change things without you:

- **E** in the open file (or the pencil button) edits text in place. Those edits live in
  the open tab only; "حفظ PDF" then opens the print dialog on the edited page instead of
  the old snapshot, and "PowerPoint" includes them.
- **The Studio** edits and saves the file itself (text, spacing, figures, pinned notes):
  `python3 <SKILL_DIR>/scripts/deck_helper.py edit --html-path <path>/exam.html`. Run
  `build.py` after it to refresh the PDF. Notes the teacher pinned for you:
  `deck_helper.py notes list --html-path ...`, then `notes done ... <id>`.

### Upgrading an older exam

An older exam has `<div class="page">` blocks and its own toolbar, and
`build.py` refuses it. Copy its page blocks into a fresh `assets/template.html`, turning
each `<div class="page"><div class="frame">...</div></div>` into
`<section class="slide"><div class="frame">...</div></section>`, move any rules it added
to its `<style>` across, and build.

## Requirements

The Studio and the slide checks need Node.js 20+. `build.py` needs Python 3 and Chrome, Chromium or Edge (it finds them on macOS,
Linux and Windows; set `CHROME=/path` otherwise). The math font is the system's
(STIX Two Math on macOS, Cambria Math on Windows); it is baked into the embedded
PDF, so the downloaded PDF looks the same everywhere.
