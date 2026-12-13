# Brand guidelines

From a logo, colours and a font to a complete brand guide: one HTML file with PDF and PowerPoint buttons, and both files on disk if asked. Arabic or English. Nothing in the result comes from another brand: every colour, pattern and mock-up is drawn from the logo, the mark and the palette in `brand.json`.

| Read or run | For |
|---|---|
| [`guideline-slides.md`](guideline-slides.md) | Every slide type: what is on it, why it exists, what to write, when to leave it out |
| `python3 scripts/guidelines.py types <id>` | The same for one type, in the terminal |
| [`examples/brand-guidelines/`](../examples/brand-guidelines/) | A complete guide for a fictional brand: `brand.json`, logo files and the finished PDF |
| `assets/guidelines/catalog.json` | Where the types, their fields and their default words are defined |
| `scripts/guideline_slides.py` | Where each slide is drawn |

## Workflow

### 1. Collect what the brand has

Read what the user gave: logo files, website, profile, older documents. Then ask for everything missing in **one** message, numbered, in the user's language.

| Input | Needed | Notes |
|---|---|---|
| Name in Arabic and in English | yes | As it is written in a sentence |
| Primary logo for light backgrounds | yes | SVG. One for dark backgrounds too, if it exists |
| Mark alone | for most visual slides | SVG, one colour, plain shapes |
| Horizontal and vertical logos | if they exist | |
| Colours | yes | Name, HEX and use. CMYK and Pantone only from the brand or its printer, never calculated |
| Font | yes | Family, files or Google Fonts, source and licence. The main family needs Arabic letters in an Arabic guide |
| Story, purpose, values, traits, voice | for the brand chapter | From the user or a source you can name. Never invented |
| Contact details | for cards, letterhead and signature | Ask whose name goes on the sample card |
| Photos | optional | Only files the brand may use |
| Owner of the guide, place of the files | yes | For the last chapter |

Do not fill a gap with an invented fact. Leave the slide out instead.

### 2. Choose the slides

There is no fixed number. Start from a set, then add and remove with `guideline-slides.md` open:

| Set | Slides | For |
|---|---|---|
| `essential` | Types every guide has | A small shop, a person, a first version |
| `standard` | Essential plus what most guides have, with chapter dividers | Most companies |
| `full` | Every type | A brand with products, places, partners and a team |

Show the user the list of slide titles before you build, as a short table, and wait for the answer.

### 3. Prepare the files

```bash
python3 scripts/guidelines.py init <folder> --set standard --lang ar
python3 scripts/prep_logos.py <source folder> <folder>/logo     # only for logos exported on a square canvas
python3 scripts/brand_fonts.py "Family Name"                    # licence, weights, Arabic letters
python3 scripts/mark_grid.py <mark.svg>                         # only for logo-construction
```

`logo-construction` may say only what `mark_grid.py` reports or what is visible in the mark. When it reports no grid, leave the slide out.

### 4. Write `brand.json`

Replace every `⟨…⟩`. Keep texts short: one sentence for an item, two lines for a headline.

| Field | What it sets |
|---|---|
| `lang` | `ar` (right to left) or `en` (left to right) |
| `name`, `tagline`, `year`, `version` | Used across the guide |
| `look` | `clean` (white title column), `bold` (title column in the primary colour), `grid` (white, with corner marks) |
| `corners` | `square`, `soft` or `round`. Match the shapes of the logo |
| `logos` | `primary`, `horizontal`, `vertical`, each with `light` and `dark` (the file **for** that background), and `mark` |
| `colors.palette` | `name`, `hex`, `role`, `use`, and optional `cmyk`, `pantone`. Roles: one `primary`; `accent`, `secondary`, `dark`, `light`, `neutral` |
| `colors.scale` | Optional `{"50": "#…", … "900": "#…"}`. Without it ten steps are made from the primary |
| `fonts` | `main`, optional `display` (headlines) and `latin`. Each has `family`, `source`, `license`, and `files` (`{"400": "Regular.ttf"}`) or `"google": true`. Without `fonts` the bundled IBM Plex Sans Arabic is used |
| `contact` | `name`, `role`, `rows` of `{icon, text}`: for the card, letterhead, signature and badge |
| `slides` | The guide, in order: `{"type": "…", …fields}` |
| `credits` | `"off"` removes the author links from the control bar |

Icons are Lucide names (`resources/icons/lucide.json`). Text may contain `<b>`, `<br>` and `<bdi>`.

### 5. Check and build

```bash
python3 scripts/guidelines.py check <folder>/brand.json
python3 scripts/guidelines.py build <folder>/brand.json --out <folder>/brand-guidelines.html \
  --pdf <folder>/brand-guidelines.pdf --pptx <folder>/brand-guidelines.pptx --shots <scratch>/shots
python3 scripts/deck_helper.py check --html-path <folder>/brand-guidelines.html --shots <scratch>/check
```

`check` lists every missing field, file, icon and colour at once. `build` prints notes: read them, they name what was drawn in one colour or left out.

### 6. Look at every slide

Open every picture in the shots folder, then the PowerPoint file. Look for: a logo that fades into its background, text that touches an edge, a mark pattern so dense it reads as noise, Latin and numbers out of order inside Arabic, an empty-looking slide that should be removed or merged.

### 7. Deliver

Give the HTML, PDF and PowerPoint, the list of slides, and where each claim came from. Say what is missing, such as CMYK values or photos.

## Rules

- **Facts come from the brand.** Values, numbers, dates and contacts are never invented. The slide goes, not the truth.
- **Never redraw a logo.** Files are used as given. A one-colour version is drawn only for the one-colour and misuse slides, or when no file is readable on a background, and the build says so.
- **Contrast is measured, not judged.** `color-contrast` uses the WCAG 2.2 formula: 4.5:1 for text, 3:1 for large text and icons.
- **Mock-ups are drawings.** A `mockup` slide takes a real photo only.
- **Keep the brand private.** The guide of a real client never goes into this repository.

## Adding a slide type

1. Add it to `assets/guidelines/catalog.json`: id, chapter, level, titles, what it shows, fields, default words in Arabic and English.
2. Add a method with the same name (dashes become underscores) to `Guide` in `scripts/guideline_slides.py`. Use boxes, text and `<svg>` only, so PowerPoint gets editable objects.
3. Run `python3 scripts/guidelines.py docs`, add it to the example and run the tests.
