---
name: kickoff-slides
description: "Builds cinematic HTML presentations, brand guidelines and print-ready exams on one engine, each delivered with one-click PDF and an editable PowerPoint download. Slides: turns a topic, paper, article or existing deck into a story-driven 1920x1080 deck (Arabic RTL or English) with Morph, narrative transitions, spotlight and pin acts, diagrams, charts, tables, equations and isometric figures. Exams: turns photos, scans or text of an exam, worksheet or quiz into A4 pages (portrait or landscape) with real math and redrawn vector figures. Brand guidelines: turns a logo, colours and a font into a complete brand book from 50 documented slide types. Also any other page size (story, square, 4:3). Use for presentations, pitch decks, lessons, PowerPoint files, brand books, style guides, and for عرض, عرض تقديمي, شرائح, سلايدات, بوربوينت, اختبار, ورقة عمل, واجب, نموذج إجابة, رتّب الاختبار, طباعة الاختبار, دليل الهوية, الدليل الإرشادي, جايدلاينز, قايدلاينز, even when the user never says HTML or PDF."
user-invocable: true
compatibility: codex, claude-code, opencode, antigravity
metadata:
  version: "0.0.10"
  author: "Mohammed Abo Alrejal"
  opencode/slash: "true"
---

# Kickoff Slides (`kickoff-slides`) v0.0.10

`<SKILL_DIR>` is the folder containing this file. Everything is bundled inside it: fonts with a redistributable license (`resources/fonts/`; Thmanyah and ZIAN are not bundled, see below), the motion runtime (`resources/engine/nm-runtime/`), the `anatomy` isometric engine (`resources/engine/anatomy/`), the layout presets the editor offers (`resources/layout-presets/`), templates (`resources/templates/`) and the Kickoff Slides Studio editor (`resources/nm-studio/nm-studio.mjs`).

All helper commands: `python3 "<SKILL_DIR>/scripts/deck_helper.py" <command>` (stdlib only; `uv run` also works).

---

## Pick the output first

| The user wants | Stage | Follow |
|---|---|---|
| Something to present: a deck, pitch, lesson, or an exam's solution on the board | 1920x1080 (or another size, below) | this file |
| Something to print for students: exam, quiz, worksheet, homework, answer key. Photos of an exam always mean this | `A4`, or `A4 landscape` | `references/exams.md`, and nothing below this table |
| A brand guide: brand book, identity guidelines, logo rules | 1920x1080 | `references/guidelines.md` (workflow) and `references/guideline-slides.md` (every slide type and what goes on it), and nothing below this table |
| A finished deck as one file with PDF and PowerPoint buttons, or an older deck brought to the current engine | unchanged | "One file with PDF and PowerPoint" in Phase 4 |

`<meta name="nm-stage" content="...">` sets the page for the screen, the PDF and PowerPoint: `A4`, `A4 landscape`, or any `WxH` in pixels such as `1920x1080`, `1080x1920` (story), `1080x1080` (square), `1440x1080` (4:3). The plan, the layouts and the gates below are made for 1920x1080; for another size start from `assets/deck-template.html` and check with `build.py --shots`.

---

## The five laws (read before anything else)

1. **Never write motion or navigation JavaScript.** Link the bundled runtime and describe intent with `data-*` attributes. A deck that contains `class SlidePresentation`, its own key handlers or its own transition CSS fails the audit.
2. **Plan first, then scaffold.** Write `deck.plan.json`, run `plan-lint` to zero errors, run `scaffold`. Never hand-write the deck skeleton.
3. **Every slide earns its motion from the story.** Each slide declares its narrative relation (`rel`) to the previous one. Continuity comes from shared elements (`morph`), not from effects.
4. **Pictures come from the topic's own world.** Anatomy figures follow the subject-first ladder; a generic dial gauge or test rig is a failure unless the topic is that object.
5. **Nothing is delivered until the gates pass:** `plan-lint`, `audit-deck`, `check` (headless Chrome), `image_fetch.py credits --check`, and `brief-check` for every anatomy figure.

Fonts: Thmanyah and ZIAN are not bundled because their licenses forbid redistribution. `stage-fonts` copies them from the user's own font folders (or `NM_FONTS_DIR`) when present; otherwise `scaffold` switches the deck to the open pairing (`open`: Readex Pro + IBM Plex Sans Arabic) and prints a note. Never download or copy those fonts into the skill yourself; tell the user once, in Arabic, where to get them if they want them.

English decks: set `"lang": "en"` in the plan (or `plan-init --lang en`); everything else is the same, left to right. In Arabic decks scaffold isolates risky Latin runs with `<bdi>`; do the same for text you add.

Arabic and RTL rules everywhere: `dir="rtl"`, right-aligned text, never split Arabic words into letters, one digit system per deck (Arabic-Indic or Western), zero emojis (inline SVG icons only).

---

## Bootstrap (install or immediate use)

Users are usually non-technical. Never ask them to run commands.

- **GitHub link + "install this skill":**
  ```bash
  git clone https://github.com/aboalrejalai/kickoff-slides.git /tmp/kickoff-slides
  python3 /tmp/kickoff-slides/scripts/deck_helper.py install
  ```
  Installs and links the skill (with runtime, templates, engines and the OpenCode `/kickoff-slides` command) for Antigravity, OpenCode, Codex, Claude Code and `~/.agents/skills`.
- **"Use it right away":** install silently if needed, then go to Phase 1 or Phase 2.

---

## Reference map (open only what the current step needs)

| Need | Read |
|---|---|
| Plan file fields, layouts, rules, commands | `references/deck-plan.md` |
| Morph, transitions, steps, entrances, camera, keys | `references/morph-and-motion.md` |
| Isolate part of a slide: focus, detail, lens, pins, slice | `references/focus-isolation.md` |
| Diagrams, charts, connectors, `nm-l-*` layouts, type scale | `references/diagrams.md` |
| Tables, equations, derivations, TeX | `references/tables-and-equations.md` |
| Images when no generator exists: search, crop, tone, credits | `references/web-images.md` |
| Exams and worksheets on A4 | `references/exams.md` (then `components.md`, `figures.md` next to it) |
| Brand guidelines: workflow, `brand.json`, commands | `references/guidelines.md` |
| Brand guidelines: what each of the 50 slide types contains | `references/guideline-slides.md` |
| What the PowerPoint button writes, page sizes, packing a deck | `references/powerpoint.md` |
| Runtime contract (API for advanced use only) | `references/runtime-contract.md` |
| Anatomy: choose the subject | `resources/engine/anatomy/references/subject-first.md` |
| Anatomy: topic-native props (`scene.mjs`) | `resources/engine/anatomy/references/scene-kit.md` |
| Anatomy: craft, API, verification | `resources/engine/anatomy/SKILL.md` and its `references/` |
| Legacy v1 decks (old `SlidePresentation` class) | `references/motion-graphics-cookbook.md` |
| A complete brand guide for a fictional brand | `examples/brand-guidelines/` (`brand.json`, logos, finished PDF) |
| A complete worked deck to imitate (14 slides, every feature, passes every gate) | `examples/showcase/` (`deck.plan.json` then `deck.html`) |

---

## Error handling (mandatory)

- Source cannot be read (URL fails, PDF unreadable): **stop** and ask the user in simple Arabic to paste the text, upload the PDF, or give another link. Never invent findings.
- An anatomy `--audit` or `brief-check` still fails after two honest fix attempts: report the exact failing line and ask how to proceed.
- A tool exits `2` (Node or Chrome missing): say so once in one line, skip that gate, continue. Exit `3` from `image_fetch.py` means no network: use its `placeholder` command.

---

## Phase 1: Story-driven Arabic explanation *(only when asked)*

Run only if the user asks to explain or simplify first ("اشرح لي هذه الورقة", "بسّط لي هذا البحث"). If they ask for slides directly, go to Phase 2.

1. Read the whole source. Extract: the problem, why earlier methods fail, the core mechanism, the results with their numbers.
2. Explain in zero-jargon Arabic: open with an everyday story, then a table "الطريقة القديمة / طريقة الورقة", then the mechanism as a physical picture, not an equation.
3. Build an interactive RTL simulator page `<project_dir>/<topic>-simulator.html` and open it with `open-files`. In Antigravity with `generative_ui`, embed it with `<agent-embed>`.

---

## Phase 2: Analyse, propose, preview *(mandatory before building)*

### 2.1 Content map

Read the source and fill this table for yourself (one row per future slide). It becomes the plan.

| Column | How to fill it |
|---|---|
| `role` | cover, section, concept, mechanism, evidence, comparison, process, quote, summary, closing |
| `rel` (to previous slide) | `next` same thread; `deeper` zoom into a part; `back-out` return to the whole; `chapter` new section; `contrast` opposite idea; `time` before/after |
| shared element | What carries over from the previous slide (title, a card, a number, a diagram node, the figure). Aim for one on most slides. |
| visual | Pick with table 2.2 |
| isolation | Which part deserves a closer look, and which act (table 2.3) |

### 2.2 Choose the visual for each slide

Describe the information, then let the advisor propose: start with `plan-init --advisor` (or add `"advisor": true`), fill each content slide's `content` (`kind`: concept, comparison, process, causal, data, finding, argument, definition, hierarchy, part-whole, timeline; plus `items`, `dimensions`, `quantities`, `sequence`, `formula`, `detail`, `entities`), and run:

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" plan-advise --plan "<project_dir>/deck.plan.json"
```

It prints, per slide, the current representation, how well it fits, the first suggestion with its reason in Arabic, and the acts (or "still": a definition, a quote or one number reads best without steps), and writes `advice.json`. Accept, override (`"visual": {"locked": true}` keeps your choice), or run `--apply` to write the suggestion into slides that fit poorly. Charts are then drawn from `content.quantities`. The table below is the same logic for a quick decision by hand.

| The slide's idea is... | Visual | Plan `visual.type` |
|---|---|---|
| A physical mechanism, a place where the work happens, or a process with real objects | Anatomy isometric figure, subject-first | `anatomy` (`mode`: `animated` if the real subject moves and the motion is the point, else `static`) |
| Steps, flow, architecture, hierarchy, cycle, actors exchanging messages | Diagram | `diagram` with `diagram_type`: flow, tree, cycle, hub, timeline, layers, swimlane, sequence |
| Positioning, proportions, overlap, comparison of two options | Diagram | matrix, funnel, pyramid, venn, compare |
| Numbers that matter | Chart | `chart`: bars, line, donut, gauge, stat |
| Exact values to compare across rows and columns (results, measurements) | Table | `table` (`columns`, `rows`; 8 x 6 at most) |
| A law, a definition, a loss function, a derivation | Equation (native MathML; TeX optional) | `equation` (`mathml`, `tex` or `lines`) |
| A story, a human moment, a place, an atmosphere | Image (generated, else web) | `image` |
| A strong sentence | Typography alone (quote layout) | `none` (never two in a row) |

### 2.3 Choose how to isolate a part of a slide

| The viewer should... | Act | Why |
|---|---|---|
| look at one card among several, then the next | `focus` | Spotlight that travels between items; the rest recedes |
| learn more about one item than fits on the slide | `detail` (`side`, `expand`, `sheet`, `popover`) | The item lifts out and a details panel grows from it |
| see fine detail inside a figure, chart or photo | `lens` | Magnifier over the live slide |
| learn the named parts of an image or figure, in order | `pins` | Numbered pins drop one by one with labelled cards |
| see what is hidden between two layers of the story | `slice` | The slide splits open and a strip with details appears |
| follow one point being emphasised, nothing else changes | `highlight` | Lightest touch |
| read a dense area closer without new content | `zoom` | Camera glides in |

Limits: at most one `detail`, `lens` or `slice` per slide; at most 6 steps per slide (4 is better). Decks of 8+ slides need at least one isolation act.

### 2.4 Anatomy proposal (subject-first)

For every slide marked `anatomy`, before proposing it to the user:

1. Open `resources/engine/anatomy/references/subject-first.md`.
2. Extract 12+ concrete nouns, 5+ verbs and 3-5 true quantities from the source.
3. Climb the Subject Ladder: (1) the thing itself, (2) its native setting as a diorama, (3) the field's own instrument or workspace, (4) the process made physical with the domain's real objects, (5) a metaphor machine only if 1-4 are written down as rejected.
4. State in one line per figure: subject, setting, what moves and what that means.

Present the proposal to the user as a table: slide, visual type, subject (for anatomy), mode (ثابتة / متحركة), isolation act.

### 2.5 Three live style previews

The colours come from the topic's own world (its materials and tools), not from a stock palette:

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" theme-derive --plan "<project_dir>/deck.plan.json" \
  --previews "<project_dir>/.kickoff-previews/slide-previews"
```

1. It reads the plan (title, headlines, `content.entities`; or `--materials "ميناء، بحر"`, `--mood calm|energetic|serious|warm|cool|dark`) and prints three named palettes (light, tinted, dark) with their contrast, all checked: ink 7:1, muted 4.5:1, accents 3:1.
2. `--previews` writes `style-a.html`, `style-b.html`, `style-c.html` (the cover and one content slide in each palette) with the runtime staged. Pair each with a font pairing if you like.
3. Open all three with `open-files`. After the user picks, `theme-derive --apply 1|2|3` writes it into the plan. The eight presets in `resources/templates/themes.json` stay available; `paper` and `ink` are not the starting point.

### 2.6 Ask the user (one message, numbered Arabic menu, or the ask tool if available)

1. **الهدف:** عرض تقديمي رئيسي / شرح تعليمي / تعمّق تقني / ملخص سريع
2. **الطول:** قصير 5-7 / متوسط 8-12 (موصى به) / طويل 12-18
3. **الكثافة:** متوازن (موصى به) / بصري أولاً / بطاقات مرجعية مفصّلة
4. **مجسمات anatomy:** اعتماد المقترح (موصى به) / متحركة في كل الشروحات / ثابتة فقط / بدون anatomy
5. **الخطوط (بالأسماء الأصلية، كلها واضحة وقابلة لقراءة الذكاء الاصطناعي والـOCR):**
   - **واضحة وكلاسيكية (موصى به للعروض والتحكيم):** `Readex Pro + IBM Plex` (`open`) / `IBM Plex Sans Arabic` (`plex`) / `Cairo` (`cairo`) / `Alexandria + IBM Plex` (`alexandria`) / `Almarai` (`almarai`) / `Tajawal` (`tajawal`) / `Noto Sans Arabic` (`noto`) / `Rubik + IBM Plex` (`rubik`)
   - **خطوط عرض فنية (اختيارية):** `Qahwa Arabic + IBM Plex` (`qahwa`) / `Setabr Display + Readex Pro` (`setabr`) / `Alkhalil Kufi + IBM Plex` (`kufi`) / `Thmanyah + KOMission` (`thmanyah`، إن كانت مثبّتة لدى المستخدم)
6. **الحركة:** Morph + تقريب الكاميرا بالأسهم (موصى به، `morph-and-zoom`) / Morph فقط (`morph-only`) / انتقال هادئ (`classic`)
7. **النمط:** A / B / C من المعاينات المفتوحة

Wait for the answer.

---

## Phase 3: Build

### 3.1 Plan

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" plan-init --target-dir "<project_dir>" --title "<العنوان>" --slides <N>
```

Fill `deck.plan.json` from the content map and the user's answers (`references/deck-plan.md` lists every field). Rules the linter enforces: first slide `cover`, last `closing` or `summary`; headline 9 words or fewer; 5 body items or fewer; continuity (shared `morph` id, or `rel` chapter/contrast, or an explicit transition); no layout three slides in a row; a diagram or chart when there is a process, comparison or evidence slide.

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" plan-lint --plan "<project_dir>/deck.plan.json"
```

Fix until `PASSED`. Read the warnings and fix the ones that are cheap.

### 3.2 Scaffold

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" scaffold --plan "<project_dir>/deck.plan.json"
```

This writes `<project_dir>/<slug>-slides.html`, stages fonts into `assets/fonts/` and the runtime into `assets/nm/`. The deck already navigates. Each slide starts with an HTML comment listing what is left to do; placeholders carry `data-nm-todo`.

### 3.3 Fill the slides

Work slide by slide. Keep the generated structure; change content, not scaffolding.

- **Text and layout:** use the type classes (`nm-t-display`, `nm-t-h1`..`nm-t-h3`, `nm-t-lead`, `nm-t-body`, `nm-t-caption`, `nm-t-num`) and the compositions scaffold already placed (`nm-l-title`, `nm-l-section`, `nm-l-split`, `nm-l-hero-figure`, `nm-l-figure-full`, `nm-l-bento-3..6`, `nm-l-cards-2..4`, `nm-l-rail`, `nm-l-quote`, `nm-l-stat-row`, `nm-l-compare`, `nm-l-steps`; details in `references/diagrams.md` section 6). Body text 28px or larger. One accent colour. No Tailwind: the deck works offline (`scaffold --tailwind` only if the user wants the editor's token panel).
- **Two languages in one deck:** write each text once per language, next to each other, marked `data-l="ar"` and `data-l="en"`; add `data-title-en` to the slides and `<meta name="nm-title" lang="en" content="...">`. The engine shows one language, sets the direction and adds the switch to the control bar (key L). Never write a language button or script in the deck.
- **Morph:** give an element the same `data-morph="id"` on two consecutive slides. Headings with identical text, identical images and diagram nodes pair automatically. Kinds: box, text, `words` (shared words fly individually), image, path, number. See `references/morph-and-motion.md`.
- **Transition:** leave `data-transition="auto"` and set `data-rel`; set a name only for a deliberate effect (`fade-through`, `push`, `zoom-through`, `iris`, `wipe`, `curtain`, `depth`, `fold`, `dissolve`, `none`).
- **Steps:** `data-step="N" data-act="reveal|zoom|highlight|focus|detail|lens|pins|slice|draw"`. Elements sharing N appear together. Arrows step first, then change slide. `data-focus-zoom` is a ceiling: the camera zooms only as far as the subject fits.
- **Images in frames:** put `data-morph` on the `<img>` inside `.nm-img`, not on the frame.
- **Live iframes** (animated anatomy): the deck keeps the arrow keys; add `data-nm-keys="frame"` only if the frame must own the keyboard.
- **Entrances:** automatic for top-level blocks. Override with `data-entrance="rise|fade|clip|scale|blur|draw|type|count|slide"`.
- **Ambient motion:** `.mg-flow`, `.mg-pulse`, `.mg-radar`, `.mg-scan`, `.mg-drift` on SVG parts, and `data-flow="on"` on diagrams. Use them where something really flows or watches; never as filler.

### 3.4 Diagrams and charts

```html
<figure class="nm-diagram" data-type="flow" data-id="pipeline" data-steps="rank">
  <script type="text/nm-diagram">
    in[المدخلات] -> enc[المشفّر] -> out[المخرجات]
    enc.accent
  </script>
</figure>
```

Pick the type with the table at the top of `references/diagrams.md`. Re-use the same `data-id` on the next slide with a different type, layout or emphasis and the nodes morph across. Reveal progressively with `data-steps="rank|node|edge|series|all"`, or name nodes yourself with `data-node-steps="enc:1, probe:2:highlight"`. `data-grow="1"` keeps a sparse diagram at natural size (default grows it to fill its cell). Connect your own cards with `data-node="a"` and `data-links="a>b: تسمية; b~>c"` on a parent.

### 3.4b Tables and equations

Tables are a real `<table>` inside `figure.nm-table`; reveal or highlight them row by row with `data-steps="row|col"`. Equations are native `<math>` (no library); TeX in `data-tex` only when the user writes TeX (scaffold stages the converter). Put `data-term="x"` on the same part of consecutive formulas so it flies to the next slide. Details: `references/tables-and-equations.md`.

### 3.5 Anatomy figures

For every `anatomy` slide:

1. Write `<project_dir>/assets/<figure>/<figure>.brief.json` (format in `subject-first.md`) and run:
   ```bash
   node "<SKILL_DIR>/resources/engine/anatomy/scripts/brief-check.mjs" "<project_dir>/assets/<figure>/<figure>.brief.json" --build "<project_dir>/assets/<figure>/build.mjs"
   ```
2. Build with topic-native props from `resources/engine/anatomy/kit/scene.mjs` (buildings, vehicles, people, technology, paperwork, terrain, logistics) plus the core kit. Start from the closest example: `examples/supply-port/` (animated scene), `examples/field-hospital/` (static scene), `examples/dial-indicator/` (smallest build).
3. Audit to zero: `node build.mjs --audit` must print `audit passed`.
4. Static: `node build.mjs --svg` and inline the SVG in the slide inside an element with `data-anatomy="<figure>"`. Animated: embed the built page in an `<iframe data-anatomy="<figure>">`; the figure must not bind global ArrowLeft/ArrowRight.
5. Match the slide theme (`--light` for light slides).

### 3.6 Images

| Environment | Do this |
|---|---|
| Antigravity | `image-generator` subagent via `invoke_subagent`, 2-3 images per batch |
| Codex | built-in `image_gen` tool; copy results to `<project_dir>/assets/img/` |
| Claude Code / OpenCode with `codex` on PATH (`which codex`) | call `codex` non-interactively to run `image_gen`, copy the result |
| Any other image-generation tool available to you | use it |
| **No generator** | web images, below |

Generated image prompts must say: "Strictly NO text, NO letters, NO numbers, NO words, NO typography anywhere in the image", plus the deck's background and accent colours and one shared art style.

**Web images (no generator):** one call searches open-licence sources, downloads the best match, crops it to the slot around its focal point, tones it to the palette and records credits:

```bash
python3 "<SKILL_DIR>/scripts/image_fetch.py" auto --query "<English keywords>" --slot 1100x900 \
  --name <slug> --project "<project_dir>" --style duotone --ink "<ink>" --paper "<paper>" --accent "<accent>"
```

Paste the printed `<figure class="nm-img ...">` snippet. If you found an image with your own web search tool, use `fetch --url ... --license ... --creator ... --source-page ...` then `fit` and `treat`. Search queries work best in English; keep one treatment (`duotone`, `mono` or `tint`) across the deck so photos from different sources read as one set. No network: `placeholder` makes an on-palette plate. Add the sources block (`credits --project DIR --format html`) to the closing slide. Never use an image with `"license": "unverified"` in a deck that will be published.

---

## Phase 4: Verify and deliver *(mandatory gate)*

Run in order and fix until each passes:

```bash
python3 "<SKILL_DIR>/scripts/deck_helper.py" audit-deck --html-path "<deck.html>"
python3 "<SKILL_DIR>/scripts/deck_helper.py" check --html-path "<deck.html>" --shots "<project_dir>/.nm-shots"
python3 "<SKILL_DIR>/scripts/image_fetch.py" credits --project "<project_dir>" --check "<deck.html>"
```

1. `audit-deck`: `"passed": true`. It checks emojis, fonts, assets, vocabulary of every `data-*` value (with suggestions), morph pairing, step numbering, detail templates, anatomy briefs, credits, and hand-written navigation.
2. `check`: opens the deck in headless Chrome, walks every slide and step, and reports text outside the stage, clipped or overlapping text, small text, low contrast, broken images, unloaded fonts, leftover morph ghosts, empty frames, broken Arabic joins, unisolated Latin runs, widows, dense slides, diagrams that use little of their box, nearly empty slides, drifting titles, tables that do not fit and formulas shown as raw TeX. Read `quality.json` in the shots folder: fix every `HOLD`, then the `FIX` items. **Open the contact sheet PNG and look at it.** Fix anything that looks cramped, misaligned or empty, then rerun.
3. Clean previews: `cleanup-previews --target-dir "<project_dir>"`.
4. Open the deck (`open-files`) and give a short Arabic summary: slide count, the visual plan, keys (الأسهم للتنقل، O للنظرة العامة، F ملء الشاشة، P حفظ PDF، E تعديل النصوص، ? المساعدة).
5. **One file with PDF and PowerPoint.** Always deliver the deck as one self-contained file. The PowerPoint button is in every deck, but a deck that still links its pictures from a folder cannot put them in the PowerPoint file; the one file can:
   ```bash
   python3 "<SKILL_DIR>/scripts/build.py" "<deck.html>" --pack "<project_dir>/<slug>.html" --pptx "<scratch>/check.pptx"
   ```
   The deck it reads is not changed, so the same command brings an older deck to the current engine. Each spotlight, pin or detail step becomes its own PowerPoint slide joined by Morph. Tell the user once what PowerPoint does not carry: the blur behind a spotlight, drawing and counting motion, and chart data sheets (`references/powerpoint.md`). The bar also carries two small links to the skill author (LinkedIn and website); add `<meta name="nm-credits" content="off">` only when the user asks for a deck without them. Animated anatomy `<iframe>` pages stay outside the one file and are left out of PowerPoint; inline the static SVG when the user needs either.
6. Offer the visual editor:
   ```bash
   python3 "<SKILL_DIR>/scripts/deck_helper.py" edit --html-path "<deck.html>"
   ```
   Exit code `2` means Node.js 20+ is missing: say so once and continue.

---

## Applying the user's pinned notes (Kickoff Slides Studio)

When `.kickoff/notes.json` exists next to the deck, apply open notes before any unrequested change. Never hand-edit `.kickoff/*.json`.

1. `deck_helper.py notes list --html-path "<deck.html>"`.
2. Read `.kickoff/current.json` if present (current slide, selected element, deck fingerprint).
3. For each note: locate the node (prefer `dataNid`, then tag, text, classes, slide); use region rectangles in 1920x1080 stage coordinates; inspect with `nm-studio inspect <deck.html> --slide <n>` when needed; apply the smallest batch through `nm-studio apply` (pass `--expect <fingerprint>` when it still matches). Never rewrite the whole deck.
4. Re-run `audit-deck` after each note. Leave a note open when it needs a user decision.
5. Close only what was done: `deck_helper.py notes done --html-path "<deck.html>" <note-id>`.
6. Repeat until no open notes remain.

The open editor picks up changes automatically; do not ask the user to reopen it.
