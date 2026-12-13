# Components and math

All class names are defined in `resources/engine/nm-runtime/nm-sheet.css` (`build.py` embeds it).
Rules for one exam go in the `<style>` of that exam and always win over it. Copy these patterns; do not
invent new styling unless a question needs something that is not here.

## Contents

- Page
- Student line
- Section
- Question
- Options
- Questions with a figure
- Blanks and answer space
- Math (MathML)
- Right-to-left rules

## Page

```html
<section class="slide"><div class="frame">
  ...sections...
  <div class="pageno"></div>
</div></section>
```

One block per A4 sheet. Keep `<div class="pageno"></div>` as the last child of
`.frame`; the script fills in "1 / 2" and the layout check measures against it.

## Student line

First page only, as the first child of `.frame`. Name on the right, class on the
left, on one line, with a rule under it.

```html
<div class="student">
  <span>الاسم:<span class="fill"></span></span>
  <span>الصف:<span class="fill short"></span></span>
</div>
```

## Section

A group of questions under one heading ("السؤال الأول: ..."). A thick rule is drawn
under each section except the last on the page.

```html
<div class="section">
  <div class="section-title">السؤال الأول: <span class="sub">اختر الإجابة الصحيحة في كل مما يأتي:</span></div>
  ...questions...
</div>
```

If a section continues on the next page, open a new `.section` there without a
title. If the source has no section headings, use one `.section` per page.

## Question

```html
<div class="q">
  <div class="q-head"><span class="num">4</span><div class="q-text">نص السؤال</div></div>
  <div class="opts">...</div>
</div>
```

A thin rule separates consecutive questions. When a `.q` follows something that is
not a question (for example a `.with-fig` block), add `class="q top-rule"` so the
rule above it is not lost.

## Options

```html
<div class="opts">
  <div class="opt"><span class="l">a</span>النص</div>
  <div class="opt"><span class="l">b</span>النص</div>
  <div class="opt"><span class="l">c</span>النص</div>
  <div class="opt"><span class="l">d</span>النص</div>
</div>
```

- `.opts` is four columns, `.opts two` is two columns (2 x 2), `.opts one` is a list.
- The page is right-to-left, so the first option lands on the right, as in the source.
- Options never wrap. Choose the column count so the longest option fits:
  short values (numbers, `√37`, `y = 4x + 5`) fit four columns on a full-width
  question; phrases (متبادلتان داخليًا) and long equations (`y + 1 = 3(x − 2)`)
  need two; next to a figure, use two. `build.py` reports a row that does not fit.
- For one row with uneven lengths, set the columns inline:
  `<div class="opts" style="grid-template-columns:1.4fr 1fr 1.1fr 1.1fr">`.
- Option labels: use one set throughout the exam, matching the source (a b c d, or
  أ ب ج د). For Arabic labels add `style="font-family:inherit"` on `.l`.

## Questions with a figure

The figure sits on the left, text on the right ("الشكل المجاور").

One figure for one question:

```html
<div class="q">
  <div class="with-fig">
    <div>
      <div class="q-head"><span class="num">9</span><div class="q-text">...</div></div>
      <div class="opts two">...</div>
    </div>
    <div class="fig"><svg width="50mm" viewBox="0 0 250 162">...</svg></div>
  </div>
</div>
```

One figure shared by several questions: put `.with-fig` directly inside the
`.section`, with all the questions that use it in the first child `<div>`.

```html
<div class="with-fig">
  <div> <div class="q">...</div> <div class="q">...</div> </div>
  <div class="fig"><svg ...>...</svg></div>
</div>
```

## Blanks and answer space

- Fill-in gap inside a sentence: `<span class="blank"></span>` (dotted line, 22mm;
  override with `style="width:35mm"`).
- Working space under an open question: `<div class="answer-space"></div>` (20mm;
  override with `style="height:35mm"`). Give more when the page has room.

- Full-width answer line: `<div class="writeline"></div>`.

## Word bank, letters, side-by-side parts

- Word bank for a fill-in question, on its own line under the section title:
  `<div class="terms">الأول - الثاني - الثالث</div>`. Use `class="blank wide"` for gaps
  that take a phrase.
- Parts labelled a, b, c: `<span class="num al">a</span>`.
- Two parts side by side with a rule between them: `<div class="halves"><div>...</div><div>...</div></div>`.
  Give it `style="min-height:66mm"` when students solve under it.
- Prompts the student completes next to a figure (الأضلاع: / الزوايا:):
  `<div class="q-text given"><div>الأضلاع:</div><div>الزوايا:</div></div>`.
- A relation between segments: `<span class="ltr"><span class="seg">GJ</span> <math><mo>≅</mo></math> <span class="seg">HJ</span></span>`.

## Math (MathML)

Write all math as MathML. It is typeset by the browser like a textbook, stays sharp
in print, and needs no library. Each token goes in its own element: `<mi>` for
letters (italic automatically), `<mn>` for numbers, `<mo>` for operators.

| Meaning | Code |
|---|---|
| variable x | `<math><mi>x</mi></math>` |
| y = 4x + 5 | `<math><mi>y</mi><mo>=</mo><mn>4</mn><mi>x</mi><mo>+</mo><mn>5</mn></math>` |
| fraction 2/3 | `<mfrac><mn>2</mn><mn>3</mn></mfrac>` |
| square root | `<msqrt><mn>37</mn></msqrt>` |
| cube root | `<mroot><mn>8</mn><mn>3</mn></mroot>` |
| power x² | `<msup><mi>x</mi><mn>2</mn></msup>` |
| subscript P₁ | `<msub><mi>P</mi><mn>1</mn></msub>` |
| degrees | `<mn>75°</mn>` (the sign inside the number, so no gap appears) |
| angle 1 | `<math><mo>∠</mo><mn>1</mn></math>` |
| m∠4 = 75° | `<math><mi>m</mi><mo>∠</mo><mn>4</mn><mo>=</mo><mn>75°</mn></math>` |
| angle ABC | `<math><mo>∠</mo><mi>ABC</mi></math>` (multi-letter `<mi>` stays upright) |
| point A(−2, 3) | `<math><mi>A</mi><mo stretchy="false" lspace="0" rspace="0">(</mo><mn>−2</mn><mo>,</mo><mn>3</mn><mo stretchy="false" lspace="0" rspace="0">)</mo></math>` |
| ≤ ≥ ≠ ≈ × ÷ ± π | `<mo>≤</mo>` ... `<mi>π</mi>` |
| parallel, perpendicular | `<mo>∥</mo>`, `<mo>⊥</mo>` |
| absolute value | `<mo>|</mo><mi>x</mi><mo>|</mo>` |

Details that matter:

- **Minus sign**: use the real minus `−` (U+2212), never the hyphen `-`.
- **Negative number**: put the sign inside the number, `<mn>−3</mn>`. Written as
  `<mo>−</mo><mn>3</mn>` after `=`, `(` or `,` it is spaced like a subtraction
  ("= − 3").
- **Negative fraction**: `<mo form="prefix">−</mo><mfrac>...</mfrac>`.
- **Parentheses**: always `<mo stretchy="false" lspace="0" rspace="0">(</mo>` and the
  same for `)`. Plain `<mo>(</mo>` adds wide gaps: "3 ( x − 2 )".
- **Segments, lines, rays, planes** are simpler outside MathML:
  `<span class="seg">AE</span>` draws the segment with a bar over it;
  `<span class="pl">FDC</span>` is a plain upright label (plane, triangle name).
  For a line or ray with an arrow over it, use
  `<math><mover><mi>AB</mi><mo>↔</mo></mover></math>` (or `→`).
- **Words inside math** (rare): `<mtext>cm</mtext>`.

## Right-to-left rules

The page is `dir="rtl"`, and that is the classic cause of flipped math ("1∠", "3−").
The template already sets `direction: ltr` on `math`, `.seg`, `.pl` and `.fig`, so:

- Put every piece of math, even a single letter or number that is part of the math
  (a slope, a point name, a variable), inside `<math>`, `.seg` or `.pl`. Bare Latin
  text in an Arabic sentence can reorder next to punctuation.
- **A list of points or values goes in one `<math>`**, separated by
  `<mspace width="0.35em"></mspace><mo>,</mo><mspace width="0.6em"></mspace>`, so
  it reads left to right in the order written: `P₁(5,−2) , P₂(1,−5)` with P₁ on the
  left. As two separate `<math>` elements the page direction would put P₁ on the
  right and P₂ on the left, which the teacher rejected as swapped.
- Two expressions joined by an Arabic word (`y = −3` و `y = 5`) stay as two
  separate `<math>` elements with the word between them; the first one appears on
  the right, which is the normal Arabic reading order.
- A question mark after math: write ` ؟` after the closing `</math>`.
- Inside SVG figures, text is already left-to-right.
