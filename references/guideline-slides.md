# Every slide a brand guide can have

<!-- Written by `python3 scripts/guidelines.py docs` from assets/guidelines/catalog.json. Edit the catalog, not this page. -->

A guide has no fixed number of slides. Pick the types the brand needs, in the order you want, and list them in `slides` in `brand.json`. A type can appear more than once.

| Level | Meaning | Types |
|---|---|---|
| core | Every guide has it | 14 |
| recommended | Most guides have it | 22 |
| optional | Add it when the brand needs it | 14 |

Every slide also takes `heading` (its own title) and `rail` (its own text beside the drawing; an empty string removes it).

## At a glance

- **Start (البداية):** [Cover](#cover), [Contents](#contents), [How to use this guide](#how-to), [Chapter divider](#divider)
- **The brand (العلامة):** [Our story](#story), [Purpose](#purpose), [Values](#values), [Personality](#personality), [Audience](#audience), [Voice and tone](#voice), [Key messages](#messaging), [Writing the name](#naming)
- **Logo (الشعار):** [Primary logo](#logo), [Logo versions](#logo-versions), [Logo construction](#logo-construction), [Clear space](#logo-clear-space), [Minimum size](#logo-min-size), [Logo on backgrounds](#logo-colors), [Logo placement](#logo-placement), [Logo misuse](#logo-misuse), [Partner logos](#logo-partners)
- **Colour (الألوان):** [Colour palette](#colors), [Colour scale](#color-scale), [Colour balance](#color-balance), [Contrast and accessibility](#color-contrast)
- **Typography (الخطوط):** [Typeface](#typeface), [Type scale](#type-scale), [Arabic with English](#type-bilingual)
- **Visual language (اللغة البصرية):** [Graphic element](#graphic-element), [Pattern](#pattern), [Photography](#photography), [Illustration](#illustration), [Icons](#icons), [Grid and spacing](#grid), [Motion](#motion), [Charts](#charts)
- **Applications (التطبيقات):** [Business card](#business-card), [Letterhead](#letterhead), [Email signature](#email-signature), [App icon](#app-icon), [Social media](#social), [Website](#website), [Presentations](#presentation), [Signage](#signage), [Merchandise](#merch), [Real application](#mockup)
- **Delivery (النشر والمتابعة):** [Files and formats](#files), [Before you publish](#checklist), [Ownership and approval](#governance), [Closing](#closing)

## Start (البداية)

### cover

**Cover** (الغلاف), core.

On the slide:

- The primary logo, large
- Document title, year and version number
- The mark cropped huge as the only decoration

Names the document and its version, so nobody works from an old copy.

| Field | Required | What to put in it |
|---|---|---|
| `title` | no | Document title. Default: Brand guidelines. |

### contents

**Contents** (المحتويات), core.

On the slide:

- Every chapter with its page number
- The slides inside each chapter

People open a guide to find one answer. This page gets them there.

Leave it out when: The guide has fewer than about ten slides.

Nothing to write: it is drawn from the brand's own files.

### how-to

**How to use this guide** (كيف تستخدم الدليل), recommended.

On the slide:

- Who the guide is for
- What is fixed and what is free
- Who to ask when the answer is not here

Tells employees, agencies and printers how strictly to read the rules.

| Field | Required | What to put in it |
|---|---|---|
| `items` | no | Three or four {name, text}. Defaults are provided. |

### divider

**Chapter divider** (فاصل الفصل), recommended.

On the slide:

- Chapter number and title, full page in a brand colour
- One line on what the chapter settles

Gives the eye a rest and makes the chapters easy to find.

| Field | Required | What to put in it |
|---|---|---|
| `title` | yes | Chapter title. |
| `text` | no | One line. |

## The brand (العلامة)

### story

**Our story** (القصة), recommended.

On the slide:

- Two or three short paragraphs
- An optional photo of the founder, the place or the product

Designers make better decisions when they know where the brand came from.

| Field | Required | What to put in it |
|---|---|---|
| `headline` | yes | The story in one line. |
| `text` | yes | Up to three short paragraphs (a list). |
| `image` | no | A photo file. |

### purpose

**Purpose** (الغاية), recommended.

On the slide:

- Mission: what the brand does and for whom
- Vision: what it wants to be true later
- Promise: what a customer can always count on

The test for every later decision: does this serve the purpose?

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | Two to four {name, text}, such as Mission, Vision, Promise. |

### values

**Values** (القيم), recommended.

On the slide:

- Three to six values, each with one sentence
- The sentence says what people do, not a slogan

Values that describe behaviour can be checked. Single words cannot.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | Three to six {name, text}. |

### personality

**Personality** (الشخصية), recommended.

On the slide:

- Three to five traits
- For each one: what it means, and where it stops

The limit matters as much as the trait: friendly, but not silly.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | Three to five {name, text, not}. `not` is the limit. |

### audience

**Audience** (الجمهور), optional.

On the slide:

- Two to four groups the brand speaks to
- What each group needs from it

Keeps the work aimed at real people.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | Two to four {name, text, icon}. `icon` is a Lucide name. |

### voice

**Voice and tone** (الصوت والنبرة), recommended.

On the slide:

- Two to four voice principles
- A real sentence for each: say this, not that

Writers copy examples, not adjectives.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | Two to four {name, say, avoid}. Both are full sentences. |

### messaging

**Key messages** (الرسائل الأساسية), optional.

On the slide:

- The tagline
- One sentence that says what the brand is
- A short paragraph ready to paste in a profile or a press release

Everyone introduces the brand in the same words.

| Field | Required | What to put in it |
|---|---|---|
| `tagline` | yes | The tagline. |
| `oneLiner` | yes | One sentence. |
| `paragraph` | yes | 40 to 60 words. |

### naming

**Writing the name** (كتابة الاسم), recommended.

On the slide:

- The correct spelling in Arabic and in English
- The common wrong spellings, crossed out

The name is written far more often than the logo is drawn.

| Field | Required | What to put in it |
|---|---|---|
| `right` | yes | One or two correct forms. |
| `wrong` | yes | Two to four wrong forms people really write. |

## Logo (الشعار)

### logo

**Primary logo** (الشعار الأساسي), core.

On the slide:

- The primary logo alone on a calm background
- Nothing else on the page

Shows the one correct drawing before any rule about it.

Nothing to write: it is drawn from the brand's own files.

### logo-versions

**Logo versions** (نسخ الشعار), core.

On the slide:

- Every approved version: primary, horizontal, vertical, mark
- When to use each one

People pick the version that fits the space instead of squeezing the wrong one.

Leave it out when: The brand has one logo file only.

Nothing to write: it is drawn from the brand's own files.

### logo-construction

**Logo construction** (بناء الشعار), optional.

On the slide:

- The mark on its real construction grid
- The unit X and what it measures

Proves the proportions and lets a sign maker check a large drawing.

Leave it out when: `mark_grid.py` finds no grid (a mark made of curves has none).

| Field | Required | What to put in it |
|---|---|---|
| `text` | yes | What the grid and the shapes are. Say only what `mark_grid.py` reports or what is visible. |

### logo-clear-space

**Clear space** (مساحة الأمان), core.

On the slide:

- The logo with its empty margin drawn and labelled X
- What X equals

Stops text, edges and other logos from crowding the logo.

| Field | Required | What to put in it |
|---|---|---|
| `ratio` | no | X as a share of the logo's height, 0.2 to 1. Default 0.5. |

### logo-min-size

**Minimum size** (أصغر مقاس), core.

On the slide:

- Each version at its smallest allowed width
- The width in millimetres for print and pixels for screens

Below this size the details close up and the name cannot be read.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | One {version, print, screen} per version. `version` is primary, horizontal, vertical or mark; widths in mm and px. Test by printing. |

### logo-colors

**Logo on backgrounds** (الشعار على الخلفيات), core.

On the slide:

- The logo on a light, a dark and a brand-colour background
- The one-colour versions, black and white

Shows which file goes on which background.

Nothing to write: it is drawn from the brand's own files.

### logo-placement

**Logo placement** (مكان الشعار), recommended.

On the slide:

- The allowed corners on a wide, a tall and a square format
- The preferred corner for right-to-left and left-to-right layouts

The logo lands in the same place across all materials.

Nothing to write: it is drawn from the brand's own files.

### logo-misuse

**Logo misuse** (أخطاء الشعار), core.

On the slide:

- Eight common mistakes drawn on the real logo: stretched, tilted, recoloured, shadowed, outlined, faded, crowded, low contrast

One picture of the mistake works better than a paragraph about it.

Nothing to write: it is drawn from the brand's own files.

### logo-partners

**Partner logos** (الشعار مع الشركاء), optional.

On the slide:

- Our logo beside a partner's, with the divider and the spacing
- The same lockup stacked

Sponsorships and joint work are where logos get misused most.

Leave it out when: The brand never appears beside other brands.

Nothing to write: it is drawn from the brand's own files.

## Colour (الألوان)

### colors

**Colour palette** (لوحة الألوان), core.

On the slide:

- Every brand colour as a large swatch
- Its name, role, HEX and RGB, plus CMYK and Pantone when known

Exact values. Nobody picks a colour from a screenshot.

Nothing to write: it is drawn from the brand's own files.

### color-scale

**Colour scale** (تدرّجات اللون), recommended.

On the slide:

- Ten steps of the primary colour, light to dark, with HEX values

Interfaces and charts need tints. Fixed steps stop people inventing their own.

Nothing to write: it is drawn from the brand's own files.

### color-balance

**Colour balance** (توازن الألوان), recommended.

On the slide:

- A proportional bar that shows how much of each colour a design uses

The same colours in other amounts look like another brand.

| Field | Required | What to put in it |
|---|---|---|
| `items` | yes | {color, pct} per colour; `color` is the name of a palette colour; the total is 100. |

### color-contrast

**Contrast and accessibility** (التباين والوصول), core.

On the slide:

- A table of every text and background pair with its measured ratio
- A clear result for each: all text, large text only, or never

Calculated with the WCAG 2.2 formula: 4.5:1 for text, 3:1 for large text and icons.

Nothing to write: it is drawn from the brand's own files.

## Typography (الخطوط)

### typeface

**Typeface** (الخط), core.

On the slide:

- One family: a large letter, the alphabet and digits, every weight
- Where to get it and its licence

The font name alone is not enough. People need the weights and the source.

| Field | Required | What to put in it |
|---|---|---|
| `font` | no | `main`, `display` or `latin`: add one slide per family. Default `main`. |
| `glyph` | no | One or two letters drawn large. |
| `note` | no | What the family is used for. |

### type-scale

**Type scale** (تسلسل النصوص), core.

On the slide:

- Every text role, from display to caption, set at its real size
- Size, weight and line height for each

A fixed scale makes any page look like the same brand.

| Field | Required | What to put in it |
|---|---|---|
| `steps` | no | {role, size, weight, line, sample} from large to small. Sizes are in px for a 1920 px page. Defaults are provided. |

### type-bilingual

**Arabic with English** (العربي مع الإنجليزي), recommended.

On the slide:

- The same message in both languages, side by side
- Alignment, size match, digits and punctuation rules

Most mistakes in bilingual work come from missing rules here.

Leave it out when: The brand writes in one language only.

| Field | Required | What to put in it |
|---|---|---|
| `ar` | yes | An Arabic headline. |
| `en` | yes | The same headline in English. |
| `rules` | no | Three or four short rules. Defaults are provided. |

## Visual language (اللغة البصرية)

### graphic-element

**Graphic element** (العنصر البصري), recommended.

On the slide:

- The shape that belongs to the brand, taken from its mark
- How it is cropped, repeated or used as a frame

People should recognise the brand with the logo covered.

| Field | Required | What to put in it |
|---|---|---|
| `items` | no | One to three of {kind, name, text}. `kind` is crop, frame, band or file (with `src`). Defaults are provided. |

### pattern

**Pattern** (النقش), optional.

On the slide:

- Up to four patterns built from the brand's own mark: turned, bricks, outline, sparse

Fills packaging, backgrounds and fabric without stock ornament.

| Field | Required | What to put in it |
|---|---|---|
| `kinds` | no | Any of turned, bricks, outline, sparse. Default: all four. |

### photography

**Photography** (الصور), recommended.

On the slide:

- Sample photos in the right style, when the brand has them
- What to look for and what to avoid: subject, light, colour, framing

Photos cover more space than any other element.

| Field | Required | What to put in it |
|---|---|---|
| `do` | yes | Three to five things to look for. |
| `avoid` | yes | Three to five things to avoid. |
| `images` | no | Up to three photo files the brand has the right to use. |

### illustration

**Illustration** (الرسوم), optional.

On the slide:

- One to three approved illustrations
- Line, colour and subject rules

Keeps drawings from different artists in one family.

Leave it out when: The brand has no illustrations.

| Field | Required | What to put in it |
|---|---|---|
| `images` | yes | One to three files. |
| `rules` | yes | Two to four rules. |

### icons

**Icons** (الأيقونات), recommended.

On the slide:

- A set of icons in one style
- The grid, the stroke width and the sizes

Mixed icon styles are the fastest way to look unfinished.

| Field | Required | What to put in it |
|---|---|---|
| `names` | yes | Eight to eighteen Lucide icon names that fit the brand's work. |
| `stroke` | no | Stroke width on a 24 px grid. Default 1.75. |

### grid

**Grid and spacing** (الشبكة والمسافات), recommended.

On the slide:

- Columns, gutters and margins on a screen, an A4 page and a square post
- The spacing steps

Alignment is what makes separate pieces look related.

| Field | Required | What to put in it |
|---|---|---|
| `base` | no | The base spacing unit in px. Default 8. |

### motion

**Motion** (الحركة), optional.

On the slide:

- Three speeds with their use
- Three easing curves with their values
- The reduced-motion rule

Motion is part of the identity on every screen.

Leave it out when: The brand has no digital product or video.

| Field | Required | What to put in it |
|---|---|---|
| `speeds` | no | Three {name, ms, text}. Defaults are provided. |

### charts

**Charts** (الرسوم البيانية), optional.

On the slide:

- A bar, a line and a share chart in the brand's colours
- Colour order and label rules

Reports and investor decks are full of charts.

Leave it out when: The brand does not publish data.

Nothing to write: it is drawn from the brand's own files.

## Applications (التطبيقات)

### business-card

**Business card** (بطاقة العمل), recommended.

On the slide:

- Front and back at true proportions (90 x 55 mm)
- Where the name, role and contact rows go

The most common printed piece.

Nothing to write: it is drawn from the brand's own files.

### letterhead

**Letterhead** (الورق الرسمي), recommended.

On the slide:

- An A4 sheet with the logo, margins and contact line, and an envelope

Letters, quotes and contracts carry the brand into formal places.

Nothing to write: it is drawn from the brand's own files.

### email-signature

**Email signature** (توقيع البريد), optional.

On the slide:

- The signature inside a message window
- Order of name, role and contact rows

Sent hundreds of times a day, so it has to be right once.

Nothing to write: it is drawn from the brand's own files.

### app-icon

**App icon** (أيقونة التطبيق), recommended.

On the slide:

- The mark on its icon tile
- The same icon at 180, 64, 32 and 16 px

The smallest place the brand lives. It must still read.

Nothing to write: it is drawn from the brand's own files.

### social

**Social media** (التواصل الاجتماعي), recommended.

On the slide:

- One to three posts in three colour treatments
- The profile picture

Where most people meet the brand first.

| Field | Required | What to put in it |
|---|---|---|
| `posts` | yes | One to three {headline, text, image}. `image` is optional. |

### website

**Website** (الموقع), optional.

On the slide:

- The home page in a browser and on a phone

Shows type, colour and buttons working together.

| Field | Required | What to put in it |
|---|---|---|
| `headline` | yes | The page headline. |
| `text` | yes | One line under it. |
| `cta` | yes | Button label. |
| `nav` | yes | Three or four menu words. |

### presentation

**Presentations** (العروض التقديمية), optional.

On the slide:

- Four sample slides: cover, text, number, closing

Teams make decks every week. Give them a pattern to follow.

| Field | Required | What to put in it |
|---|---|---|
| `headline` | yes | A sample cover headline. |
| `point` | yes | A sample sentence. |
| `number` | yes | A true number and what it measures: {value, label}. |

### signage

**Signage** (اللوحات), optional.

On the slide:

- A facade sign and a wayfinding totem

Large sizes and long distances need their own rules.

Leave it out when: The brand has no physical place.

| Field | Required | What to put in it |
|---|---|---|
| `directions` | yes | Two to four {text, icon}. |

### merch

**Merchandise** (المطبوعات والهدايا), optional.

On the slide:

- A tote bag, a cup and a badge

Shows how quiet the logo can be on a real object.

Leave it out when: The brand makes no printed items.

Nothing to write: it is drawn from the brand's own files.

### mockup

**Real application** (تطبيق حقيقي), optional.

On the slide:

- One full-page photo of the identity in use
- A short caption

A real photo is the strongest proof the system works.

Leave it out when: There is no real photo yet. Never present a render as a real photo.

| Field | Required | What to put in it |
|---|---|---|
| `image` | yes | A photo file, 1920 x 1080 or larger. |
| `caption` | yes | What it shows. |

## Delivery (النشر والمتابعة)

### files

**Files and formats** (الملفات والصيغ), core.

On the slide:

- A table of file formats and when to use each
- Where the files live

Most wrong logos come from people who could not find the right file.

| Field | Required | What to put in it |
|---|---|---|
| `location` | yes | The folder or link that holds the brand files. |
| `items` | no | {name, format, use} rows. Defaults are provided. |

### checklist

**Before you publish** (قبل النشر), recommended.

On the slide:

- Six to eight yes-or-no questions

The page people print and keep beside the screen.

| Field | Required | What to put in it |
|---|---|---|
| `items` | no | Six to eight short questions. Defaults are provided. |

### governance

**Ownership and approval** (الملكية والاعتماد), recommended.

On the slide:

- Who owns the guide and who approves exceptions
- What needs approval and what does not
- The version history

A guide without an owner is out of date within a year.

| Field | Required | What to put in it |
|---|---|---|
| `owner` | yes | Role or name of the owner. |
| `approval` | yes | What needs approval. |
| `free` | yes | What anyone may do without asking. |
| `versions` | yes | {version, date, note}, newest first. |

### closing

**Closing** (الختام), core.

On the slide:

- The logo
- Who to contact about the brand

Ends with a person to ask.

| Field | Required | What to put in it |
|---|---|---|
| `text` | yes | Contact line for brand questions. |
| `title` | no | Default: Questions? Ask us. |
