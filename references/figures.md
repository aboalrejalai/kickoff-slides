# Figures: reading them and redrawing them

Figures are redrawn as inline SVG. Never crop the photo into the page and never
describe a figure in words instead of drawing it: the point of this skill is an
exam where the drawings are as clean as the text.

## Contents

- Reading a hand-drawn figure
- How faithful, how exact
- SVG conventions
- Computing coordinates
- Placing labels
- Recipes
- Checking a figure

## Reading a hand-drawn figure

Before drawing, write down (in your reasoning) a structured description. A figure is
fully determined by these five things, and each one is a place where a careless
reading produces a wrong exam:

1. **Objects.** Every line, ray, segment, curve, box and axis. For each: is it a
   line (arrows at both ends), a ray (one arrow), or a segment (none)? Solid or
   dashed? Dashed usually means a hidden edge of a solid.
2. **Topology.** What crosses what, what meets at a shared point, what is parallel,
   what is vertical or horizontal. Which lines pass through an intersection and
   continue, and which stop at it.
3. **Marks.** Parallel marks (a solid arrowhead in the middle of a line), tick marks
   for equal lengths, right-angle squares, angle arcs, dots on points.
4. **Labels and their regions.** This is the critical one. An intersection of two
   lines makes four regions. A label names the angle of the region it sits in, so
   record each label as "at intersection P: above/below line 1, left/right of
   line 2". A label moved to the neighboring region is a different angle (often the
   supplement), and the question gets a different answer.
5. **Proportions.** Roughly where things are: the vertex is midway between the
   lines, the transversal leans right at about 50°, the box is wider than tall.

Example, from a real exam (two parallel lines, a bent transversal):

```
objects : two horizontal lines (arrows both ends); a bent path of two rays meeting
          at a vertex V between the lines (arrows at both far ends)
topology: upper ray goes from V up-right, crosses the top line and continues;
          lower ray goes from V down and slightly right, crosses the bottom line
marks   : parallel mark (solid arrowhead) on the right part of each line
labels  : "30°" at the top crossing: above the top line, right of the ray
          "x°"  at V: inside the bend, on the right
          "100°" at the bottom crossing: above the bottom line, right of the ray
shape   : V is midway between the lines; upper ray about 50° from horizontal,
          lower ray about 80°
```

Scribbles are deletions: in that same photo the teacher had crossed out a label on
the left of each crossing and rewritten it on the right. The rewritten position is
the real one.

Use the question text to resolve doubt about the drawing (if the text says the
lines are parallel, they are; if the options are 110° and 130°, the two labels are
the given angles). Do not use it to change what the figure shows.

## How faithful, how exact

The target is the figure the teacher drew, cleaned up. In order of priority:

1. **Topology, marks and label regions exactly as in the source.** No exceptions.
2. **Overall shape as in the source.** The teacher who tested this skill rejected a
   figure that was mathematically exact (a ray at a true 30°) because it no longer
   looked like the drawing: the vertex had moved off-center and the bend looked
   wrong. Textbook figures are "not to scale" all the time; a labeled 30° drawn at
   50° is normal, a figure with a different shape is not.
3. **True angles and lengths** only when they agree with the shape, or when the
   question depends on measuring or reading the drawing (a graph, a number line, a
   coordinate grid, a ruler). Those must be exact.

Do not add anything the source does not have: no angle arcs, no extra labels, no
grid, no right-angle squares "for clarity". Added marks can give away an answer or
change which angle a label seems to name. If the drawing is ambiguous without one,
keep it as drawn and mention it in the report.

If the user supplies a reference image for a figure (for example the textbook
version), match that image's shape and keep the values the exam uses.

## SVG conventions

```html
<div class="fig">
  <svg width="50mm" viewBox="0 0 250 160">
    <line class="ln" x1="10" y1="45" x2="240" y2="45" marker-start="url(#arr)" marker-end="url(#arr)"/>
    <text x="136" y="40">30°</text>
  </svg>
</div>
```

- Set only `width` (in mm) and `viewBox`; the height follows. Typical width is
  40 to 62mm. Work in a viewBox about 200 to 250 units wide: at that size the
  template's 15-unit label text prints at a readable size (2.5 to 3mm x-height).
  Crop the viewBox tightly, since empty margins cost page height.
- Classes: `ln` main stroke; `ln dash` dashed (hidden edges); `thin` light stroke
  for arcs, boxes and grid; `it` italic text for variables.
- Arrowheads: `marker-end="url(#arr)"` and/or `marker-start="url(#arr)"`. The marker
  is defined once per file in the template and points along the line automatically.
- Text is upright by default. Variables are italic: `<text class="it">x</text>`.
  Mixed: `<text><tspan>6</tspan><tspan class="it">x</tspan> + 13</text>`,
  `<text><tspan class="it">x</tspan>°</text>`. Point names (A, B) are upright.
- Black only. Filled shapes (dots, parallel marks) use `fill="#000"`.

## Computing coordinates

SVG's y axis points down. Compute coordinates instead of estimating them; a line
that misses its intersection by two units is visible in print.

A ray from point `(x0, y0)` at angle `θ` above the horizontal, pointing right, of
length `r`, ends at:

```
x = x0 + r·cos θ        y = y0 − r·sin θ       (use + r·sin θ for "below")
```

Where that ray crosses a horizontal line `y = Y`:

```
x = x0 + (y0 − Y) / tan θ      (ray going up)
x = x0 + (Y − y0) / tan θ      (ray going down)
```

Worked example (the bent transversal above): lines at y = 45 and y = 125, vertex
V = (85, 85), upper ray at 50°, lower ray at 80° below horizontal.

```
upper ray crosses y=45  at x = 85 + 40/tan50° = 118.6
upper ray ends    y=8   at x = 85 + 77/tan50° = 149.7
lower ray crosses y=125 at x = 85 + 40/tan80° = 92.1
lower ray ends    y=155 at x = 85 + 70/tan80° = 97.3
path: M149.7,8 L85,85 L97.3,155
```

The crossing points are what you place labels against, so compute them even though
the path only needs the endpoints.

An angle arc of radius `r` at vertex `(vx, vy)`, from direction `α` to direction `β`
(degrees, counterclockwise from the positive x axis):

```
start = (vx + r·cos α, vy − r·sin α)     end = (vx + r·cos β, vy − r·sin β)
<path class="thin" d="M start A r,r 0 0 0 end"/>
```

Sweep flag `0` draws counterclockwise on screen (from α up to β when β > α); use
large-arc flag `1` only for angles over 180°.

For anything with more than a few computed points, run a few lines of Python to get
the numbers rather than doing trigonometry by hand.

## Placing labels

- SVG text is positioned by the left end of its baseline. A 15-unit label is about
  10 units tall and 7 to 8 units wide per character. Use `text-anchor="end"` for a
  label that must end at a point (for example text to the left of a line).
- An angle label goes inside its region, 12 to 25 units from the vertex along the
  region's bisector, far enough that it touches neither line. In a narrow region
  move it further out, where the region is wider.
- Check the region with the line's actual x at the label's y (use the crossing
  formulas), not by eye.
- Point names go just outside the shape, on the side away from the edges meeting at
  that point. Interior points sit beside their dot, clear of dashed lines.

## Recipes

Coordinates below are real, from `assets/example-exam.html`. Adapt, do not copy
blindly: positions must follow the source drawing.

**Two parallel lines and a transversal, angles numbered 1 to 8**

```html
<svg width="62mm" viewBox="0 0 240 160">
  <line class="ln" x1="10" y1="45" x2="230" y2="45" marker-start="url(#arr)" marker-end="url(#arr)"/>
  <line class="ln" x1="10" y1="112" x2="230" y2="112" marker-start="url(#arr)" marker-end="url(#arr)"/>
  <line class="ln" x1="86" y1="152" x2="158" y2="8" marker-start="url(#arr)" marker-end="url(#arr)"/>
  <text x="124" y="38">1</text><text x="151" y="38">2</text>
  <text x="117" y="62">4</text><text x="141" y="62">3</text>
  <text x="90" y="105">5</text><text x="118" y="105">6</text>
  <text x="83" y="129">8</text><text x="108" y="129">7</text>
</svg>
```

The numbering order (which number is in which of the eight regions) varies between
exams and decides the answers. Copy it from the source, region by region.

**Parallel mark** (solid arrowhead on a line at y = 45):
`<path d="M192,40 L206,45 L192,50 Z" fill="#000"/>`

**Rectangular prism (box) with hidden edges**

```html
<svg width="50mm" viewBox="0 0 190 150">
  <path class="ln" d="M20,50 H110 V130 H20 Z"/>                              <!-- front face -->
  <path class="ln" d="M20,50 L70,15 H160 V95 L110,130 M110,50 L160,15"/>      <!-- visible back edges -->
  <path class="ln dash" d="M70,15 V95 H160 M70,95 L20,130"/>                  <!-- hidden edges -->
  <text x="6" y="52">A</text> ... one <text> per vertex ...
</svg>
```

The back face is the front face shifted by one offset (here +50, −35). The three
edges meeting at the hidden back-bottom corner are dashed. Vertex names decide which
edges are parallel or skew, so map each name to its corner from the source and then
verify with the questions (if the question says AE is parallel to DF, both must be
vertical edges in your drawing).

**Coordinate axes with a line**

```html
<svg width="40mm" viewBox="0 0 200 130">
  <rect class="thin" x="1" y="1" width="198" height="128"/>   <!-- only if the source has a box -->
  <line class="ln" x1="18" y1="78" x2="182" y2="78" marker-end="url(#arr)"/>
  <line class="ln" x1="78" y1="120" x2="78" y2="12" marker-end="url(#arr)"/>
  <line class="ln" x1="32" y1="30" x2="168" y2="112" marker-start="url(#arr)" marker-end="url(#arr)"/>
  <text x="176" y="70" class="it">x</text>
  <text x="62" y="20" class="it">y</text>
</svg>
```

For a graph with a scale, draw a grid with a fixed unit (for example 20 units per
grid step), put the origin on a grid point, and compute every plotted point from its
real coordinates: `(ox + 20·x, oy − 20·y)`. Tick labels go under the x axis and left
of the y axis. Here exactness is required.

**Two parallel vertical lines cut by a transversal, algebraic labels**

```html
<svg width="50mm" viewBox="0 0 250 175">
  <line class="ln" x1="85" y1="155" x2="85" y2="10" marker-end="url(#arr)"/>
  <line class="ln" x1="155" y1="155" x2="155" y2="10" marker-end="url(#arr)"/>
  <line class="ln" x1="12" y1="112" x2="240" y2="72"/>
  <text x="78" y="88" text-anchor="end"><tspan>6</tspan><tspan class="it">x</tspan> + 13</text>
  <text x="163" y="108"><tspan>3</tspan><tspan class="it">x</tspan> + 88</text>
  <text x="81" y="171" class="it">a</text>
  <text x="151" y="171" class="it">b</text>
</svg>
```

**Other common pieces**

- Triangle or polygon: `<path class="ln" d="M x1,y1 L x2,y2 L x3,y3 Z"/>`.
- Circle: `<circle class="ln" cx cy r/>`; center dot `<circle cx cy r="2" fill="#000"/>`.
- Right-angle square at vertex V between unit directions u and w, side s = 9:
  `M V+s·u L V+s·u+s·w L V+s·w`, class `thin`.
- Equal-length tick: a short `thin` stroke across the middle of the segment,
  perpendicular to it.
- Number line: one long arrowed `ln` line, short vertical ticks at a fixed spacing,
  numbers centered under the ticks with `text-anchor="middle"`.
- Table of values: an HTML `<table>` in the question, not SVG.

## Checking a figure

After `build.py --shots`, open the page screenshot and compare each figure with the
source using the same five-point description: objects, topology, marks, label
regions, proportions. Read each label's region off the screenshot ("30° is above the
top line and right of the ray") and confirm it equals the region recorded from the
source. Then check the print-quality details: no label touches or crosses a line,
arrowheads are not cut off by the viewBox, dashed and solid edges are as in the
source.
