# Kickoff Slides

Cinematic 1920x1080 HTML presentations, written by an AI agent from a plan. You describe the story and the content; the bundled runtime handles every transition, step, morph, camera move, diagram and chart through `data-*` attributes, with no hand-written JavaScript. Arabic (right to left) and English decks are both first-class.

The same engine builds print-ready A4 exams and worksheets from photos or text, and every file can carry its own one-click PDF and an editable PowerPoint download.

| | |
| :--- | :--- |
| Version | 0.0.6 (see [CHANGELOG](CHANGELOG.md)) |
| Author | Mohammed Abo Alrejal ([@aboalrejalai](https://github.com/aboalrejalai)) |
| License | MIT, see [LICENSE](LICENSE) |
| Works with | Claude Code, Codex, OpenCode, Antigravity |

## Install

Send the repository link to your agent and ask it to install the skill. Or run:

```bash
git clone https://github.com/aboalrejalai/kickoff-slides.git /tmp/kickoff-slides
python3 /tmp/kickoff-slides/scripts/deck_helper.py install
```

The installer registers `kickoff-slides` (with its `anatomy` figure engine and the bundled fonts) for every agent it finds, and adds the `/kickoff-slides` command where supported.

> **For AI agents:** when a user shares `https://github.com/aboalrejalai/kickoff-slides` and asks to install or use it, run the two commands above, then read [`SKILL.md`](./SKILL.md) and follow its workflow without asking the user to run any setup.

## Use

Ask your agent for a deck, for example: "Use kickoff-slides to make a 10-slide presentation about <topic>". The agent plans the deck, builds it, runs the checks and opens it for you.

In a finished deck:

| Key | Action |
| :--- | :--- |
| Arrows, Space, PgUp/PgDn | Next or previous step or slide |
| Shift + arrows | Skip steps |
| Home / End | First or last slide |
| O | Overview of all slides |
| Z | Camera zoom in or out |
| F | Full screen |
| P | Save as PDF |
| B | Black screen |
| E | Edit text in place |
| ? | Shortcut list |

### Exams and worksheets

Send a photo, a scan or the text: "Use kickoff-slides to type up this exam". You get one HTML file with A4 pages, equations as real math and figures redrawn as vector drawings. It works offline, and its bar saves the PDF or PowerPoint. `assets/example-exam.html` is a complete example.

### PowerPoint

Every deck and exam has a **PowerPoint** button. It writes the file from the open page, edits included: text, tables, shapes and equations stay editable, shared elements move with Morph, and each spotlight or pin becomes its own slide. Charts arrive as shapes without a data sheet, and blur becomes plain dimming. `build.py deck.html --pack out.html` gives an existing deck the same buttons without changing it.

Finish a deck with `--pack` before sharing it: a deck that still links its pictures from a folder cannot put them in the PowerPoint file.

### Page sizes

`1920x1080`, `A4`, `A4 landscape`, or any `WxH` in pixels (story, square, 4:3), the same on screen, in the PDF and in PowerPoint.

### Author links

The control bar has two small links to the author, LinkedIn and website. They never appear on slides, in the PDF or in PowerPoint. `<meta name="nm-credits" content="off">` in the deck removes them.

### Save as PDF

Every deck has a **Save PDF** button in the control bar (or press **P**). It shows all slides with every step revealed, one 1920x1080 page per slide, and opens the print dialog; choose "Save as PDF". The deck returns to the current slide afterwards. Adding `?nm-print` to the deck URL gives the same print layout.

## Features

| Part | What it does |
| :--- | :--- |
| Motion runtime (`resources/engine/nm-runtime/`) | Shared-element morph with arcs and springs, ten narrative transitions chosen from each slide's relation to the previous one, unified steps, camera zoom, overview, edit mode, PDF export |
| Isolation acts | `focus` spotlight, `detail` lift with a details panel, `lens` magnifier, `pins` numbered callouts, `slice` split with an inserted strip |
| Diagrams and layouts | 18 diagram and chart types from a short text syntax with automatic layout, connectors between any elements, ready `nm-l-*` slide compositions |
| `anatomy` figures | Isometric SVG figures drawn from the topic's own world, 71 ready parts, and a `brief-check` that rejects generic props |
| Images | Generated images, or open-license web images cropped around their focus, colour-matched and credited automatically |
| Plan and checks | `plan-lint`, `scaffold` from the plan, `audit-deck` and a headless Chrome `check` (overflow, clipped text, contrast, fonts, density) |
| Kickoff Slides Studio | A local visual editor for manual edits and pinned notes for the agent |
| Exam pages (`references/exams.md`) | A4 components for questions, options, figures and answer space, with a layout check that names clipped pages |
| PowerPoint and PDF (`scripts/build.py`) | One self-contained file with both downloads inside |
| Showcase (`examples/showcase/`) | A 14-slide deck that uses every feature and passes every check |

## Requirements

- Python 3.10 or newer (standard library only).
- Node.js 20 or newer (for `anatomy` figures, the headless check and the editor).
- Google Chrome (for `check` and `build.py`).

## Commands

```bash
python3 scripts/deck_helper.py install
python3 scripts/deck_helper.py stage-fonts --target-dir /path/to/project
python3 scripts/deck_helper.py plan-init --target-dir /path/to/project --title "Title" --slides 10
python3 scripts/deck_helper.py plan-lint --plan /path/to/project/deck.plan.json
python3 scripts/deck_helper.py scaffold --plan /path/to/project/deck.plan.json
python3 scripts/deck_helper.py audit-deck --html-path /path/to/project/deck.html
python3 scripts/deck_helper.py check --html-path /path/to/project/deck.html --shots /path/to/project/.nm-shots
python3 scripts/image_fetch.py auto --query "container port crane" --slot 1100x900 --name port --project /path/to/project
python3 scripts/deck_helper.py edit --html-path /path/to/project/deck.html
python3 scripts/deck_helper.py notes list --html-path /path/to/project/deck.html
python3 scripts/build.py /path/to/exam.html --shots /path/to/shots
python3 scripts/build.py /path/to/deck.html --pack /path/to/one-file.html
python3 scripts/deck_helper.py uninstall
```

## Development

```bash
python3 -m unittest discover -s tests/python
cd editor && npm ci && npx tsc --noEmit -p . && npx vitest run
cd tests/runtime && npm install && npm test
```

The editor bundle `resources/nm-studio/nm-studio.mjs` is the build of `editor/` (`cd editor && npm run build`, then copy `dist/nm-studio.mjs`). CI checks that they match.

## Roadmap

New slide types and ready identity templates for any project: project pitches, investor decks, teaching explainers and data reports.

## License

MIT, see [LICENSE](LICENSE). Bundled fonts and components keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
