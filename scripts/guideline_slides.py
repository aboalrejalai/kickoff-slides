"""How every brand guideline slide is drawn: one method per slide type, named after its id in
assets/guidelines/catalog.json (logo-clear-space is drawn by logo_clear_space).

A method gets the slide's fields from brand.json and returns HTML. Most return only the specimen
(a 1200 x 888 px area); `page()` puts the title rail beside it. Full-page slides return `full(...)`.
Only plain boxes, text and <svg> are used, because those become editable objects in PowerPoint.
"""
import base64
import html as htmllib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "assets" / "guidelines" / "catalog.json").read_text(encoding="utf-8"))
TYPES = {s["id"]: s for s in CATALOG["slides"]}
ICONS = json.loads((ROOT / "resources" / "icons" / "lucide.json").read_text(encoding="utf-8"))
PICTURES = {".jpg": "jpeg", ".jpeg": "jpeg", ".png": "png", ".svg": "svg+xml", ".webp": "webp"}
RED = "#C8281E"
W, H = 1200, 888  # the specimen area


# ---------- colour ----------
def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def lum(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4  # noqa: E731
    r, g, b = (f(c / 255) for c in rgb(h))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def mix(a, b, t):
    """a with a share t of b."""
    return "#" + "".join("%02X" % round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))


def ramp(primary):
    """Ten steps of one colour: the colour itself stands at the step nearest to its own lightness."""
    import math
    light = [.97, .93, .86, .77, .67, .57, .48, .39, .31, .23]
    own = (116 * max(lum(primary), 0.0089) ** (1 / 3) - 16) / 100
    at = min(range(1, 9), key=lambda i: math.fabs(light[i] - own))
    out = {}
    for i, name in enumerate((50, 100, 200, 300, 400, 500, 600, 700, 800, 900)):
        if i == at:
            c = primary
        elif i < at:
            c = mix("#FFFFFF", primary, (1 - light[i]) / (1 - light[at]) * 0.96)
        else:
            c = mix(primary, "#000000", (light[at] - light[i]) / light[at] * 0.92)
        out[str(name)] = c.upper()
    return out


def flat(svg):
    """Illustrator writes colours as classes (.a{fill:#000}). Put them on the shapes, so they cannot leak into other logos."""
    css = "".join(re.findall(r"<style[^>]*>(.*?)</style>", svg, re.S))
    if not css:
        return svg
    css = re.sub(r"<!\[CDATA\[|\]\]>|/\*.*?\*/", "", css, flags=re.S)
    rules = {}
    for names, body in re.findall(r"([^{}]+)\{([^{}]*)\}", css):
        for n in names.split(","):
            if not re.fullmatch(r"\.[\w-]+", n.strip()):
                return svg  # more than classes: leave the file as it is
            rules.setdefault(n.strip()[1:], {}).update((k.strip(), v.strip()) for k, v in (d.split(":", 1) for d in body.split(";") if ":" in d))

    def put(m):
        tag, props = m.group(0), {}
        for c in m.group(2).split():
            props.update(rules.get(c, {}))
        tag = tag.replace(m.group(1), "")
        add = "".join(' %s="%s"' % (k, v) for k, v in props.items() if not re.search(r"\s%s=" % re.escape(k), tag))
        return re.sub(r"^<([\w:]+)", lambda t: t.group(0) + add, tag)
    svg = re.sub(r"<style[^>]*>.*?</style>", "", svg, flags=re.S)
    return re.sub(r'<[\w:]+\b[^>]*?(\sclass="([^"]*)")[^>]*>', put, svg)


def simple(svg):
    """True when a logo is plain shapes, so it can sit in the page as vectors without touching other logos."""
    return not re.search(r"<(style|image|text|use|mask|filter|clipPath|linearGradient|radialGradient)\b|url\(|\sclass=", svg)


class Guide:
    def __init__(self, brand, base, notes):
        self.b, self.base, self.notes = brand, pathlib.Path(base), notes
        self.lang = brand.get("lang", "ar")
        self.rtl = self.lang == "ar"
        self.side = "right" if self.rtl else "left"  # where reading starts
        self.name = brand["name"][self.lang]
        self.palette = brand["colors"]["palette"]
        role = lambda *names: next((c["hex"].upper() for n in names for c in self.palette if c.get("role") == n), None)  # noqa: E731
        self.P = role("primary")
        self.INK = role("dark") or "#14161A"
        self.PAPER = role("light") or "#FFFFFF"
        if lum(self.PAPER) < 0.8:
            self.PAPER = "#FFFFFF"
        self.A = role("accent", "secondary") or self.P
        self.SOFT = mix(self.PAPER, self.P, 0.07)
        self.LINE = mix(self.PAPER, self.INK, 0.16)
        t = 0.62
        while contrast(mix(self.PAPER, self.INK, t), self.SOFT) < 4.6 and t < 1:
            t += 0.04
        self.MUTED = mix(self.PAPER, self.INK, t)
        self.DEEP = self.INK if lum(self.INK) < 0.08 else "#14161A"
        self.scale = {k: v.upper() for k, v in (brand["colors"].get("scale") or ramp(self.P)).items()}
        # the primary, when it can carry text on paper
        self.TITLE = self.P if contrast(self.P, self.PAPER) >= 4.5 else self.INK
        self.r = {"square": 0, "soft": 14, "round": 32}[brand.get("corners", "square")]
        self.MP = self.P if contrast(self.P, self.PAPER) >= 2 else self.INK  # the mark on a light page
        self.look = brand.get("look", "clean")
        self.files = {}
        self.logos = {k: v for k, v in brand["logos"].items() if k != "mark"}
        self.mark_svg = self.read(brand["logos"]["mark"]) if brand["logos"].get("mark") else None
        self.contact = brand.get("contact") or {}
        self.number = self.total = 0
        self.chapter = ""

    # ---------- words ----------
    def L(self, key, **kw):
        s = CATALOG["labels"][key][self.lang]
        for k, v in kw.items():
            s = s.replace("{%s}" % k, str(v))
        return s

    def t(self, s):
        """Text to HTML. <b>, <br> and <bdi> are kept; everything else is escaped."""
        s = htmllib.escape(str(s), quote=False).replace("kickoff-slides", '<bdi dir="ltr">kickoff-slides</bdi>')
        s = re.sub(r"&lt;(/?(?:b|bdi)|br ?/?)&gt;", r"<\1>", s)
        if self.rtl and not re.search(r"[\u0600-\u06ff]", s) and re.search(r"[A-Za-z]", s):
            return '<bdi dir="ltr">%s</bdi>' % s
        if self.rtl:  # numbers with a Latin unit, e-mail addresses and links keep their order
            s = re.sub(r"(?<![\w>])((?:\+?\d[\d .×x:/-]*\d)|[\w.+-]+@[\w.-]+|(?:https?://)?[\w-]+(?:\.[\w-]+)+(?:/[\w./-]*)?)(?![\w<])", r'<bdi dir="ltr">\1</bdi>', s)
        return s

    def ltr(self, s):
        return '<bdi dir="ltr">%s</bdi>' % htmllib.escape(str(s))

    def on(self, bg):
        """Readable text colour on a background."""
        best = max(("#FFFFFF", self.INK), key=lambda c: contrast(c, bg))
        return best if contrast(best, bg) >= 4.5 else max(("#FFFFFF", "#000000"), key=lambda c: contrast(c, bg))

    # ---------- files ----------
    def path(self, name):
        p = pathlib.Path(name).expanduser()
        return p if p.is_absolute() else self.base / p

    def read(self, name):
        if name not in self.files:
            p = self.path(name)
            self.files[name] = flat(p.read_text(encoding="utf-8")) if p.suffix.lower() == ".svg" else None
        return self.files[name]

    def uri(self, name):
        p = self.path(name)
        return "data:image/%s;base64,%s" % (PICTURES[p.suffix.lower()], base64.b64encode(p.read_bytes()).decode())

    def picture(self, name, style, alt=""):
        return '<img src="%s" alt="%s" style="display:block;object-fit:cover;%s">' % (self.uri(name), htmllib.escape(alt), style)

    def ratio(self, name):
        svg = self.read(name)
        if svg is None:
            data = self.path(name).read_bytes()
            if data[:8] == b"\x89PNG\r\n\x1a\n":
                return int.from_bytes(data[16:20], "big") / int.from_bytes(data[20:24], "big")
            return 1.6
        box = re.search(r'viewBox="([^"]+)"', svg)
        if box:
            v = [float(x) for x in re.split(r"[\s,]+", box.group(1).strip())]
            return v[2] / v[3]
        w, h = (float(re.search(r'<svg[^>]*\s%s="([\d.]+)' % a, svg).group(1)) for a in ("width", "height"))
        return w / h

    # ---------- logo, mark, icons ----------
    def draw(self, svg, w, h, color=None, style="", stroke=None):
        svg = svg[svg.index("<svg"):]
        head, body = re.match(r"<svg\b[^>]*>", svg).group(0), re.sub(r"^<svg\b[^>]*>|</svg>\s*$", "", svg, flags=re.S)
        box = re.search(r'viewBox="([^"]+)"', head)
        box = box.group(1) if box else "0 0 %s %s" % tuple(re.search(r'\s%s="([\d.]+)' % a, head).group(1) for a in ("width", "height"))
        fill = re.search(r'\sfill="([^"]+)"', head)
        if color:
            body = re.sub(r'\sfill="(?!none)[^"]*"', "", body)
            body = re.sub(r"fill\s*:\s*(?!none)[^;\"}]+;?", "", body)
            fill = color
        else:
            fill = fill.group(1) if fill else None
        extra = ' fill="%s"' % fill if fill else ""
        if stroke:
            body = re.sub(r'\sfill="(?!none)[^"]*"', "", body)
            extra = ' fill="none" stroke="%s" stroke-width="%s" vector-effect="non-scaling-stroke"' % stroke
            body = re.sub(r"<(path|rect|circle|ellipse|polygon)\b", r'<\1 vector-effect="non-scaling-stroke"', body)
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" width="%.1f" height="%.1f"%s style="display:block;overflow:visible;flex:none;%s" aria-hidden="true">%s</svg>' % (box, w, h, extra, style, body)

    def seen(self, name, bg):
        """The weakest contrast of a logo file's colours on a background."""
        colors = re.findall(r'(?:fill|stroke)\s*[=:]\s*"?(#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3})\b', self.read(name) or "")
        colors = ["#" + "".join(x * 2 for x in c[1:]) if len(c) == 4 else c for c in colors]
        return min((contrast(c, bg) for c in colors), default=9)

    def pick(self, version, bg):
        """(file, colour to draw it in or None): the version made for this background, or a one-colour drawing."""
        v = self.logos.get(version) or self.logos["primary"]
        dark = self.on(bg) == "#FFFFFF"
        for name in ((v.get("dark"), v["light"]) if dark else (v["light"], v.get("dark"))):
            if name and self.seen(name, bg) >= 1.8:
                return name, None
        self.notes.add("No file of the %s logo is readable on %s, so it was drawn in one colour. Add a version for that background if the brand has one." % (version if version in self.logos else "primary", bg))
        return v["light"], self.on(bg)

    def logo(self, version="primary", bg=None, w=600, h=300, color=None, style="", stroke=None):
        """A logo version, the right file for the background, as large as fits in w x h."""
        if version == "mark":
            return self.mark(color or (self.on(bg) if bg and contrast(self.P, bg) < 2 else self.P), min(w, h), style, stroke)
        if color or stroke:
            name = (self.logos.get(version) or self.logos["primary"])["light"]
        else:
            name, color = self.pick(version, bg or self.PAPER)
        k = self.ratio(name)
        w, h = (w, w / k) if w / k <= h else (h * k, h)
        svg = self.read(name)
        if svg and (simple(svg) or color or stroke):
            return self.draw(svg, w, h, color, style, stroke)
        if color or stroke:
            self.notes.add("%s is a picture, so its one-colour version cannot be drawn. Use an SVG logo." % name)
        return '<img src="%s" alt="%s" style="display:block;flex:none;width:%.1fpx;height:%.1fpx;%s">' % (self.uri(name), htmllib.escape(self.name), w, h, style)

    def size(self, version, w, h):
        k = self.ratio(self.b["logos"]["mark"] if version == "mark" else (self.logos.get(version) or self.logos["primary"])["light"])
        return (w, w / k) if w / k <= h else (h * k, h)

    def mark(self, color, size, style="", stroke=None):
        svg = self.mark_svg
        if svg is None:
            return ""
        k = self.ratio(self.b["logos"]["mark"])
        w, h = (size, size / k) if k >= 1 else (size * k, size)
        return self.draw(svg, w, h, color, style, stroke)

    def icon(self, name, size=48, color=None, stroke=1.75, style=""):
        return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="%d" height="%d" fill="none" stroke="%s" stroke-width="%s" '
                'stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none;%s" aria-hidden="true">%s</svg>'
                % (size, size, color or self.TITLE, stroke, style, ICONS[name]))

    def tile(self, kind, w, h, step, color, stroke=None):
        """The mark repeated over w x h as one drawing."""
        svg = self.mark_svg
        box = [float(x) for x in re.split(r"[\s,]+", re.search(r'viewBox="([^"]+)"', svg).group(1).strip())]
        body = re.sub(r"^.*?<svg\b[^>]*>|</svg>\s*$", "", svg, flags=re.S)
        body = re.sub(r'\s(?:fill|stroke)="(?!none)[^"]*"', "", body)
        share = {"turned": 1.008, "bricks": 0.62, "outline": 0.66, "sparse": 0.3}[kind]
        k = step * share / max(box[2], box[3])
        out = []
        for j in range(-1, int(h // step) + 2):
            for i in range(-1, int(w // step) + 2):
                cx, cy = (i + .5) * step, (j + .5) * step
                if kind in ("bricks", "sparse") and j % 2:
                    cx += step / 2
                if cx - step > w or cy - step > h or (kind == "sparse" and (i + j) % 2):
                    continue
                turn = (i % 2 + 2 * (j % 2)) % 4 * 90 if kind == "turned" else 0
                if kind == "turned":
                    turn = {0: 0, 1: 90, 2: 270, 3: 180}[i % 2 + 2 * (j % 2)]
                out.append('<g transform="translate(%.1f %.1f) rotate(%d) scale(%.4f) translate(%.2f %.2f)">%s</g>'
                           % (cx, cy, turn, k, -box[0] - box[2] / 2, -box[1] - box[3] / 2, body))
        paint = 'fill="none" stroke="%s" stroke-width="%s"' % (color, 2 / k) if stroke else 'fill="%s"' % color
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" style="display:block;position:absolute;inset:0" aria-hidden="true"><g %s>%s</g></svg>' % (w, h, w, h, paint, "".join(out))

    # ---------- pieces ----------
    def box(self, inner, style="", cls=""):
        return '<div class="%s" style="%s">%s</div>' % (cls, style, inner)

    def center(self, inner, bg, style=""):
        return self.box(inner, "display:flex;align-items:center;justify-content:center;background:%s;border-radius:%dpx;overflow:hidden;position:relative;%s" % (bg, self.r, style))

    def cap(self, s, color=None, style=""):
        return '<p class="cap" style="%s%s">%s</p>' % ("color:%s;" % color if color else "", style, self.t(s))

    def rows(self, items, icon="", size=30):
        """name + text rows with a hairline between them, filling the height."""
        out = ""
        for i, it in enumerate(items):
            out += self.box('<h3 style="width:330px;flex:none;font-size:%dpx">%s</h3><p style="flex:1;font-size:%dpx">%s</p>' % (size + 8, self.t(it["name"]), size, self.t(it["text"])),
                            "display:flex;gap:48px;align-items:flex-start;padding:38px 0;border-top:2px solid %s" % (self.TITLE if not i else self.LINE))
        return self.box(out, "width:100%;align-self:center")

    def full(self, inner, bg, ink=None, style=""):
        return {"full": inner, "bg": bg, "ink": ink or self.on(bg), "style": style}

    def lockup_contact(self, color, size=24, gap=14, icon=None):
        return "".join(self.box(self.icon(r.get("icon", "phone"), size, icon or color) + '<p style="font-size:%dpx;color:%s">%s</p>' % (size, color, self.t(r["text"])),
                                "display:flex;align-items:center;gap:%dpx" % gap) for r in self.contact.get("rows", []))

    # ---------- start ----------
    def cover(self, s):
        bg = self.P
        ink = self.on(bg)
        ghost = self.mark(mix(bg, ink, 0.1), 1180, "position:absolute;inset-inline-end:-190px;top:-50px")
        title = s.get("title") or self.L("guide")
        return self.full(ghost + self.box(
            self.logo("primary", bg, 620, 270) +
            self.box('<h1 style="font-size:104px;line-height:1.25">%s</h1>' % self.t(title) +
                     '<p style="font-size:34px;margin-top:20px">%s %s</p><p style="font-size:34px">%s</p>' % (self.L("version"), self.ltr(self.b["version"]), self.ltr(self.b["year"])), ""),
            "position:absolute;inset:110px 120px 100px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start"), bg, ink)

    def contents(self, s):
        groups, cur = [], None
        for i, it in enumerate(self.b["slides"], 1):
            kind = it["type"]
            if kind in ("cover", "contents"):
                continue
            if kind == "divider" or cur is None:
                cur = [self.title_of(it), i, []]
                groups.append(cur)
                if kind == "divider":
                    continue
                cur[0] = next(c[self.lang] for c in CATALOG["chapters"] if c["id"] == TYPES[kind]["chapter"])
            cur[2].append((self.title_of(it), i))
        size = 24 if sum(len(g[2]) for g in groups) > 24 else 26
        cols = [[], [], [], []] if len(groups) > 6 else [[], [], []]
        weight = [0] * len(cols)
        target = sum(len(g[2]) + 2.6 for g in groups) / len(cols)
        c = 0
        for g in groups:  # chapters stay in reading order
            w = len(g[2]) + 2.6
            if c < len(cols) - 1 and weight[c] and weight[c] + w * 0.5 > target:
                c += 1
            cols[c].append(g)
            weight[c] += w
        body = ""
        for col in cols:
            inner = ""
            for title, at, items in col:
                inner += '<div style="margin-bottom:42px"><h3 style="font-size:34px;color:%s;padding-bottom:12px;margin-bottom:12px;border-bottom:2px solid %s">%s</h3>' % (self.TITLE, self.TITLE, self.t(title))
                inner += "".join('<a href="#/%d" style="display:flex;justify-content:space-between;gap:20px;font-size:%dpx;line-height:1.75;color:inherit;text-decoration:none"><span>%s</span><span style="color:%s">%d</span></a>' % (n, size, self.t(t), self.MUTED, n) for t, n in items) + "</div>"
            body += self.box(inner, "flex:1;min-width:0")
        return self.full('<h2 style="position:absolute;top:88px;inset-inline-start:96px;font-size:72px;color:%s">%s</h2>' % (self.TITLE, self.t(self.title_of(s))) +
                         self.box(body, "position:absolute;top:236px;inset-inline:96px;display:flex;gap:64px"), self.PAPER, self.INK)

    def how_to(self, s):
        return self.rows(s.get("items") or CATALOG["defaults"]["how-to"][self.lang])

    def divider(self, s):
        order = [i for i, x in enumerate(self.b["slides"], 1) if x["type"] == "divider"]
        n = order.index(self.number)
        strong = [c for c in (self.P, self.DEEP, self.A) if max(contrast("#FFFFFF", c), contrast(self.INK, c)) >= 4.5]
        bg = strong[n % len(strong)]
        ink = self.on(bg)
        ghost = self.mark(mix(bg, ink, 0.12), 820, "position:absolute;inset-inline-end:-120px;bottom:-140px")
        return self.full(ghost + '<p style="position:absolute;top:96px;inset-inline-start:120px;font-size:44px;font-weight:700">%s</p>' % self.ltr("%02d" % (n + 1)) +
                         self.box('<h2 style="font-size:148px;line-height:1.2">%s</h2>' % self.t(s["title"]) +
                                  ('<p style="font-size:38px;margin-top:28px;max-width:980px">%s</p>' % self.t(s["text"]) if s.get("text") else ""),
                                  "position:absolute;bottom:110px;inset-inline-start:120px"), bg, ink)

    # ---------- brand ----------
    def story(self, s):
        text = s["text"] if isinstance(s["text"], list) else [s["text"]]
        words = '<h3 style="font-size:60px;line-height:1.35;color:%s;margin-bottom:40px">%s</h3>' % (self.TITLE, self.t(s["headline"])) + "".join('<p style="font-size:30px;line-height:1.8;margin-bottom:22px">%s</p>' % self.t(p) for p in text)
        if s.get("image"):
            return self.box(self.box(words, "flex:1;align-self:center") + self.picture(s["image"], "width:500px;height:888px;border-radius:%dpx" % self.r), "display:flex;gap:64px;width:100%")
        return self.box(words, "align-self:center;max-width:1040px")

    def purpose(self, s):
        n = len(s["items"])
        out = ""
        for i, it in enumerate(s["items"]):
            first = i == 0
            bg = self.P if first else self.SOFT
            ink = self.on(bg) if first else self.INK
            out += self.box('<p style="font-size:28px;font-weight:700;color:%s">%s</p><p style="font-size:%dpx;line-height:1.5;font-weight:%d">%s</p>' % (ink if first else self.TITLE, self.t(it["name"]), 48 if first else 34, 700 if first else 500, self.t(it["text"])),
                            "flex:%s;background:%s;color:%s;border-radius:%dpx;padding:44px 52px;display:flex;flex-direction:column;justify-content:space-between;gap:24px" % ("1.5" if first else "1", bg, ink, self.r))
        return self.box(out, "display:flex;flex-direction:column;gap:%dpx;width:100%%;height:100%%" % (24 if n < 4 else 18))

    def values(self, s):
        return self.rows(s["items"], size=30 if len(s["items"]) < 5 else 26)

    def personality(self, s):
        out = ""
        for it in s["items"]:
            out += self.box('<h3 style="font-size:44px;color:%s">%s</h3><p style="font-size:28px;margin-top:18px;line-height:1.7">%s</p>' % (self.TITLE, self.t(it["name"]), self.t(it["text"])) +
                            (self.box(self.cap(self.L("but-not")) + '<p style="font-size:28px">%s</p>' % self.t(it["not"]), "margin-top:auto;padding-top:24px;border-top:2px solid %s" % self.LINE) if it.get("not") else ""),
                            "flex:1;display:flex;flex-direction:column;background:%s;border-radius:%dpx;padding:44px 36px" % (self.SOFT, self.r))
        return self.box(out, "display:flex;gap:24px;width:100%;height:660px;align-self:center")

    def audience(self, s):
        out = ""
        for i, it in enumerate(s["items"]):
            out += self.box(self.box(self.icon(it.get("icon", "users"), 64, self.on(self.P)), "width:128px;height:128px;flex:none;border-radius:%dpx;background:%s;display:flex;align-items:center;justify-content:center" % (self.r, self.P)) +
                            self.box('<h3 style="font-size:40px">%s</h3><p style="font-size:30px;margin-top:8px">%s</p>' % (self.t(it["name"]), self.t(it["text"])), "flex:1"), "display:flex;gap:40px;align-items:center")
        return self.box(out, "display:flex;flex-direction:column;gap:64px;width:100%;align-self:center")

    def verdict(self, good, size=34):
        return self.icon("check" if good else "x", size, self.TITLE if good else RED, 3)

    def voice(self, s):
        out = ""
        for i, it in enumerate(s["items"]):
            say = self.box(self.box(self.verdict(1) + self.cap(self.L("say")), "display:flex;gap:12px;align-items:center") + '<p style="font-size:30px;line-height:1.6;margin-top:10px;font-weight:500">%s</p>' % self.t(it["say"]), "flex:1.1")
            no = self.box(self.box(self.verdict(0) + self.cap(self.L("avoid")), "display:flex;gap:12px;align-items:center") + '<p style="font-size:28px;line-height:1.6;margin-top:10px;color:%s">%s</p>' % (self.MUTED, self.t(it["avoid"])), "flex:1")
            out += self.box('<h3 style="width:230px;flex:none;font-size:36px">%s</h3>' % self.t(it["name"]) + say + no, "display:flex;gap:40px;padding:36px 0;border-top:2px solid %s" % (self.TITLE if not i else self.LINE))
        return self.box(out, "width:100%;align-self:center")

    def messaging(self, s):
        return self.box(self.box(self.cap(self.L("tagline"), self.on(self.P)) + '<p style="font-size:76px;font-weight:700;line-height:1.3">%s</p>' % self.t(s["tagline"]), "background:%s;color:%s;border-radius:%dpx;padding:56px 60px;flex:1.1;display:flex;flex-direction:column;justify-content:space-between" % (self.P, self.on(self.P), self.r)) +
                        self.box(self.cap(self.L("one-liner")) + '<p style="font-size:40px;font-weight:500;line-height:1.5;margin-top:10px">%s</p>' % self.t(s["oneLiner"]), "padding:0 60px") +
                        self.box(self.cap(self.L("paragraph")) + '<p style="font-size:28px;line-height:1.8;margin-top:10px">%s</p>' % self.t(s["paragraph"]), "padding:0 60px"),
                        "display:flex;flex-direction:column;gap:44px;width:100%;height:100%")

    def naming(self, s):
        right = "".join('<p style="font-size:120px;font-weight:700;line-height:1.6;color:%s" dir="auto">%s</p>' % (self.TITLE, self.t(x)) for x in s["right"])
        wrong = "".join(self.box(self.verdict(0, 32) + '<p style="font-size:40px;color:%s;text-decoration:line-through;text-decoration-color:%s" dir="auto">%s</p>' % (self.MUTED, RED, self.t(x)), "display:flex;gap:18px;align-items:center") for x in s["wrong"])
        return self.box(self.box(self.box(self.verdict(1) + self.cap(self.L("right")), "display:flex;gap:12px;align-items:center;margin-bottom:12px") + right, "flex:1;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:start;background:%s;border-radius:%dpx;padding:40px 60px" % (self.SOFT, self.r)) +
                        self.box(self.cap(self.L("wrong"), style="margin-bottom:20px") + self.box(wrong, "display:grid;grid-template-columns:1fr 1fr;gap:24px 60px"), "padding:0 60px"), "display:flex;flex-direction:column;gap:48px;width:100%;height:100%")

    # ---------- logo ----------
    def logo_(self, s):
        return {"bleed": self.logo("primary", self.SOFT, 860, 440), "bg": self.SOFT}

    def versions(self):
        return [v for v in ("primary", "horizontal", "vertical") if v in self.logos] + (["mark"] if self.mark_svg else [])

    def logo_versions(self, s):
        out = ""
        vs = self.versions()
        for v in vs:
            out += self.box(self.center(self.logo(v, self.SOFT, 400, 220) if v != "mark" else self.mark(self.MP, 190), self.SOFT, "flex:1") +
                            self.box('<p style="font-size:30px;font-weight:700">%s</p>' % self.L(v) + self.cap(self.L("use-" + v)), "padding-top:16px"), "display:flex;flex-direction:column;height:%s" % ("100%" if len(vs) < 3 else "428px"))
        return self.box(out, "display:grid;grid-template-columns:repeat(2,1fr);gap:32px;width:100%;height:100%")

    def logo_construction(self, s):
        g = self.geo["grid"]
        size = 820
        u = size / max(g["cols"], g["rows"])
        w, h = u * g["cols"], u * g["rows"]
        ox, oy = g["origin"]
        vb = [float(x) for x in self.geo["viewBox"].split()]
        k = u / g["unit"]
        body = re.sub(r"^.*?<svg\b[^>]*>|</svg>\s*$", "", self.mark_svg, flags=re.S)
        body = re.sub(r'\sfill="(?!none)[^"]*"', "", body)
        lines = "".join('<path d="M%.1f -30V%.1f"/>' % (i * u, h + 30) for i in range(g["cols"] + 1)) + "".join('<path d="M-30 %.1fH%.1f"/>' % (i * u, w + 30) for i in range(g["rows"] + 1))
        c, r = g["highlight"]
        hi = self.A if self.A != self.P else self.DEEP
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -32 %.0f %.0f" width="%.0f" height="%.0f" style="display:block"><g fill="%s" transform="scale(%.4f) translate(%.3f %.3f)">%s</g>'
               '<g stroke="%s" stroke-width="1.5" fill="none">%s</g><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s"/><text x="%.1f" y="%.1f" font-size="%.0f" font-weight="700" text-anchor="middle" fill="%s" style="direction:ltr">X</text></svg>'
               % (w + 64, h + 64, w + 64, h + 64, self.P, k, -ox, -oy, body, mix(self.PAPER, self.INK, .45), lines, c * u, r * u, u, u, hi, (c + .5) * u, (r + .5) * u + min(u, 120) * .18, min(u, 120) * .5, self.on(hi)))
        return self.center(svg, self.PAPER, "width:100%;height:100%")

    def logo_clear_space(self, s):
        q = float(s.get("ratio", 0.5))
        bw, bh = 1100, 700
        k = self.size("primary", 1000, 1000)
        k = k[0] / k[1]
        h = min(bh / (1 + 2 * q), bw / (k + 2 * q))
        w, x = h * k, h * q
        tint = mix(self.PAPER, self.P, .16)
        cell = lambda pos: '<div style="position:absolute;%s;width:%.1fpx;height:%.1fpx;background:%s;display:flex;align-items:center;justify-content:center;font-size:%dpx;font-weight:700;color:%s">X</div>' % (pos, x, x, tint, min(52, max(24, x * .4)), self.INK)  # noqa: E731
        inner = "".join(cell(p) for p in ("top:0;left:0", "top:0;right:0", "bottom:0;left:0", "bottom:0;right:0")) + self.box(self.logo("primary", self.PAPER, w + .1, h + .1), "position:absolute;left:%.1fpx;top:%.1fpx;outline:2px dashed %s" % (x, x, mix(self.PAPER, self.P, .6)))
        words = {1: "full", .5: "half", .33: "third", .25: "quarter"}
        v = self.L(words[round(q, 2)]) if round(q, 2) in words else "%d%%" % round(q * 100)
        return self.box(self.box(inner, "position:relative;width:%.1fpx;height:%.1fpx;border:2px dashed %s;background:%s" % (w + 2 * x, h + 2 * x, self.P, self.PAPER)) + '<p style="font-size:34px;font-weight:700">%s</p>' % self.t(self.L("x-is", v=v)),
                        "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;width:100%;height:100%")

    def logo_min_size(self, s):
        out = ""
        for i, it in enumerate(s["items"]):
            v = it["version"]
            px = it["screen"]
            num = lambda n, unit, label: self.box(self.cap(label) + '<p style="font-size:56px;font-weight:700;line-height:1.5">%s <span style="font-size:28px;font-weight:400">%s</span></p>' % (self.ltr(n), unit), "width:240px;flex:none")  # noqa: E731
            out += self.box(self.box(self.logo(v, self.PAPER, px, px * 3), "width:330px;flex:none;display:flex;align-items:center;justify-content:flex-start") + '<p style="flex:1;font-size:32px;font-weight:700">%s</p>' % self.L(v) +
                            num(it["print"], self.L("mm"), self.L("print")) + num(it["screen"], self.L("px"), self.L("screen")), "display:flex;gap:32px;align-items:center;padding:44px 0;border-top:2px solid %s" % (self.TITLE if not i else self.LINE))
        return self.box(out, "width:100%;align-self:center")

    def logo_colors(self, s):
        cells = [("on-light", self.PAPER, None), ("on-dark", self.DEEP, None), ("on-primary", self.P, None), ("one-black", "#FFFFFF", "#000000"), ("one-white", "#000000", "#FFFFFF")]
        out = ""
        for i, (key, bg, color) in enumerate(cells):
            ink = "#FFFFFF" if contrast("#FFFFFF", bg) > 4.5 else self.INK
            out += self.box(self.logo("primary", bg, 320, 170, color) + self.cap(self.L(key), ink, "position:absolute;bottom:20px;inset-inline-start:28px"),
                            "grid-column:span %d;position:relative;display:flex;align-items:center;justify-content:center;background:%s;border-radius:%dpx;%s" % (2 if i > 1 else 3, bg, self.r, "border:2px solid %s" % self.LINE if lum(bg) > .8 else ""))
        return self.box(out, "display:grid;grid-template-columns:repeat(6,1fr);grid-template-rows:1fr 1fr;gap:24px;width:100%;height:100%")

    def logo_placement(self, s):
        start, end = ("right", "left") if self.rtl else ("left", "right")

        def frame(w, h, label, m, lw):
            size = self.size("horizontal", lw, lw * .6)
            spot = lambda pos, main=False, word="": self.box(self.logo("horizontal", self.PAPER, lw, lw * .6) if main else "", "position:absolute;%s;width:%.0fpx;height:%.0fpx;%s" % (pos, size[0], size[1], "" if main else "border:2px dashed %s" % mix(self.PAPER, self.INK, .45)))  # noqa: E731
            inner = (spot("top:%dpx;%s:%dpx" % (m, start, m), True) + spot("top:%dpx;%s:%dpx" % (m, end, m)) + spot("bottom:%dpx;%s:%dpx" % (m, start, m)) + spot("bottom:%dpx;%s:%dpx" % (m, end, m)))
            return self.box(self.box(inner, "position:relative;width:%dpx;height:%dpx;background:%s;border:2px solid %s" % (w, h, self.PAPER, mix(self.PAPER, self.INK, .3))) + self.cap(label, style="margin-top:14px"), "")
        key = self.box(self.box(self.mark(self.MP, 30) or "", "width:44px") + self.cap(self.L("best")) + self.box("", "width:44px;height:28px;border:2px dashed %s;margin-inline-start:24px" % mix(self.PAPER, self.INK, .45)) + self.cap(self.L("allowed")), "display:flex;gap:14px;align-items:center")
        cover = self.box(self.box(self.logo("primary", self.P, 190, 120), "width:400px;height:225px;background:%s;display:flex;align-items:center;justify-content:center" % self.P) + self.box(self.cap(self.L("cover-only"), style="margin-bottom:24px") + key, ""), "display:flex;gap:40px;align-items:flex-end")
        return self.box(self.box(frame(800, 450, self.L("wide"), 40, 190) + cover, "display:flex;flex-direction:column;justify-content:space-between;height:100%") +
                        self.box(frame(330, 470, self.L("tall"), 28, 120) + frame(300, 300, self.L("square"), 26, 110), "display:flex;flex-direction:column;justify-content:space-between;height:100%"), "display:flex;justify-content:space-between;width:100%;height:100%")

    def logo_misuse(self, s):
        g = lambda **k: self.logo("primary", self.SOFT, 190, 120, **k)  # noqa: E731
        low = mix(self.P, "#FFFFFF", .12) if lum(self.P) < .5 else mix(self.P, "#000000", .1)
        odd = "#8E44AD" if abs(rgb(self.P)[0] - 142) + abs(rgb(self.P)[2] - 173) > 120 else "#2E8B57"
        crowd = self.box(g() + '<p style="font-size:24px;font-weight:700;line-height:1;margin-top:-4px;white-space:nowrap">%s</p>' % self.t(self.L("guide")), "")
        shadow = self.box(self.logo("primary", self.SOFT, 190, 120, color=mix(self.SOFT, self.INK, .38), style="position:absolute;left:9px;top:9px") + self.box(g(), "position:relative"), "position:relative")
        cells = [("stretch", g(style="transform:scaleX(1.28) scaleY(.7)")), ("tilt", g(style="transform:rotate(-16deg)")), ("recolor", g(color=odd)), ("shadow", shadow),
                 ("outline", g(stroke=(self.INK, 2))), ("fade", self.box(g(color=mix(self.SOFT, self.INK, .16)), "")), ("crowd", crowd), ("low", self.logo("primary", "#FFFFFF", 190, 120, color=self.P))]
        out = ""
        for key, art in cells:
            out += self.box(self.center(art, low if key == "low" else self.SOFT, "flex:1") + self.box(self.verdict(0, 30) + '<p style="font-size:26px">%s</p>' % self.L(key), "display:flex;gap:10px;align-items:center;padding-top:14px"), "display:flex;flex-direction:column")
        return self.box(out, "display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:1fr 1fr;gap:28px 22px;width:100%;height:100%")

    def logo_partners(self, s):
        def ghost(w, h):
            return self.box('<p style="font-size:26px;color:%s;font-weight:500;white-space:nowrap">%s</p>' % (self.MUTED, self.L("partner")), "width:%dpx;height:%dpx;border:2px dashed %s;display:flex;align-items:center;justify-content:center;flex:none" % (w, h, self.MUTED))
        side = self.logo("horizontal", self.SOFT, 380, 130) + self.box("", "width:3px;height:150px;background:%s" % self.INK) + ghost(330, 120)
        stack = self.logo("horizontal", self.SOFT, 260, 100) + self.box("", "height:3px;width:280px;background:%s" % self.INK) + ghost(260, 92)
        one = lambda bg: self.logo("horizontal", bg, 240, 90) + self.box("", "width:3px;height:100px;background:%s" % self.on(bg)) + self.box('<p style="font-size:24px;color:%s;font-weight:500;white-space:nowrap">%s</p>' % (self.on(bg), self.L("partner")), "width:210px;height:84px;border:2px dashed %s;display:flex;align-items:center;justify-content:center" % self.on(bg))  # noqa: E731
        return self.box(self.center(side, self.SOFT, "gap:64px;flex:1.1") + self.box(self.center(stack, self.SOFT, "flex-direction:column;gap:34px;width:440px") + self.center(one(self.P), self.P, "gap:40px;flex:1"), "display:flex;gap:24px;flex:1"),
                        "display:flex;flex-direction:column;gap:24px;width:100%;height:100%")

    # ---------- colour ----------
    def colors(self, s):
        order = sorted(self.palette, key=lambda c: c.get("role") != "primary")
        main, rest = order[0], order[1:]

        def swatch(c, big):
            bg = c["hex"].upper()
            ink = self.on(bg)
            vals = [("HEX", bg), ("RGB", " ".join(map(str, rgb(bg))))] + [(k.upper() if k == "cmyk" else "Pantone", c[k]) for k in ("cmyk", "pantone") if c.get(k)]
            rows = "".join('<p style="font-size:%dpx;line-height:1.6;text-align:%s" dir="ltr">%s %s</p>' % (28 if big else 22, self.side, k, htmllib.escape(str(v))) for k, v in vals)
            return self.box('<div><p style="font-size:%dpx;font-weight:700;line-height:1.3">%s</p>%s</div><div style="text-align:start">%s</div>' % (60 if big else 34, self.t(c["name"]), '<p style="font-size:%dpx;margin-top:6px">%s</p>' % (28 if big else 22, self.t(c["use"])) if c.get("use") else "", rows),
                            "background:%s;color:%s;border-radius:%dpx;padding:%s;display:flex;flex-direction:column;justify-content:space-between;%s" % (bg, ink, self.r, "48px" if big else "28px 30px", "border:2px solid %s;" % self.LINE if lum(bg) > .8 else ""))
        cols = 1 if len(rest) < 4 else 2
        return self.box(swatch(main, 1) + self.box("".join(swatch(c, 0) for c in rest), "display:grid;grid-template-columns:repeat(%d,1fr);grid-auto-rows:1fr;gap:16px" % cols), "display:grid;grid-template-columns:1fr 1.1fr;gap:16px;width:100%;height:100%")

    def color_scale(self, s):
        out = "".join(self.box('<p style="font-size:30px;font-weight:700" dir="ltr">%s</p><p style="font-size:28px" dir="ltr">%s</p>' % (k, v), "flex:%s;background:%s;color:%s;display:flex;align-items:center;justify-content:space-between;padding:0 44px" % (1.7 if v == self.P else 1, v, self.on(v))) for k, v in self.scale.items())
        return self.box(out, "display:flex;flex-direction:column;width:100%%;height:100%%;border-radius:%dpx;overflow:hidden" % self.r)

    def color_balance(self, s):
        by = {c["name"]: c["hex"].upper() for c in self.palette}
        out = ""
        for it in s["items"]:
            bg = by[it["color"]]
            wide = it["pct"] >= 9
            out += self.box('<p style="font-size:%dpx;font-weight:700" dir="ltr">%d%%</p>' % (64 if it["pct"] >= 20 else 34, it["pct"]) + ('<p style="font-size:28px">%s</p>' % self.t(it["color"]) if it["pct"] >= 18 else ""),
                            "flex:%s;min-width:%dpx;background:%s;color:%s;padding:36px %dpx;display:flex;flex-direction:column;justify-content:space-between;%s" % (it["pct"], 96 if wide else 80, bg, self.on(bg), 36 if it["pct"] >= 18 else 14, "border:2px solid %s;" % self.LINE if lum(bg) > .8 else ""))
        return self.box(out, "display:flex;width:100%;height:100%")

    def color_contrast(self, s):
        cols = self.palette[:6]
        head = '<tr><th style="text-align:start">%s</th>%s</tr>' % (self.L("bg") + " / " + self.L("text-on"), "".join('<th>%s</th>' % self.t(c["name"]) for c in cols))
        body = ""
        for bg in cols:
            body += '<tr><th style="text-align:start">%s</th>' % self.t(bg["name"])
            for fg in cols:
                if fg is bg:
                    body += '<td></td>'
                    continue
                r = contrast(fg["hex"], bg["hex"])
                r = int(r * 100) / 100  # WCAG: never round up
                good = r >= 4.5
                part = r >= 3
                style = "background:%s;color:%s" % (bg["hex"], fg["hex"]) if part else "color:%s" % self.MUTED
                body += '<td style="%s"><b style="font-size:32px" dir="ltr">%.1f</b><br><span style="color:%s">%s</span></td>' % (style, int(r * 10) / 10, self.on(bg["hex"]) if part else self.MUTED, self.L("all-text" if good else "large-only" if part else "never"))
            body += "</tr>"
        return '<table class="gt" data-nm-small style="width:100%%;height:%dpx;align-self:center;table-layout:fixed">%s%s</table>' % (min(888, 100 + 128 * len(cols)), "<thead>%s</thead>" % head, "<tbody>%s</tbody>" % body)

    # ---------- type ----------
    def face(self, key):
        return self.fonts.get(key) or self.fonts["main"]

    def typeface(self, s):
        f = self.face(s.get("font", "main"))
        fam = "font-family:'%s',var(--nm-font-body)" % f["css"]
        ar = f["arabic"] and s.get("font") != "latin"
        glyph = s.get("glyph") or ("ضـ" if ar else "Aa")
        letters = "ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن هـ و ي" if ar else "A B C D E F G H I J K L M N O P Q R S T U V W X Y Z a b c d e f g h i j k l m n o p q r s t u v w x y z"
        weights = f["weights"][-5:] if len(f["weights"]) > 5 else f["weights"]
        ink = self.on(self.P)
        panel = self.box('<p style="%s;font-size:%dpx;line-height:1.2;font-weight:700">%s</p>' % (fam, 300 if len(glyph) > 1 else 420, self.t(glyph)) + '<p style="%s;font-size:40px;font-weight:700;position:absolute;bottom:36px;inset-inline-start:44px" dir="ltr">%s</p>' % (fam, htmllib.escape(f["family"])),
                         "width:500px;flex:none;background:%s;color:%s;border-radius:%dpx;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden" % (self.P, ink, self.r))
        samples = "".join(self.box('<p style="%s;font-size:%dpx;font-weight:%d;line-height:1.35;white-space:nowrap" dir="auto">%s</p><p class="cap" style="white-space:nowrap">%s %s</p>' % (fam, 72 if len(weights) < 4 else 44, w, self.t(self.name if ar or not self.rtl else self.b["name"]["en"]), self.L("w%d" % w), self.ltr(w)), "display:flex;justify-content:space-between;align-items:baseline;padding:%dpx 0;border-top:2px solid %s" % (16 if len(weights) < 4 else 8, self.LINE)) for w in weights)
        digits = '<p style="%s;font-size:30px;line-height:1.7;margin-top:10px" dir="ltr">0 1 2 3 4 5 6 7 8 9</p>' % fam
        source = self.box("".join(self.box(self.cap(self.L(k)) + '<p style="font-size:26px">%s</p>' % self.t(f[v]), "flex:1") for k, v in (("source", "source"), ("licence", "license"))), "display:flex;gap:30px;margin-top:auto;padding-top:20px")
        return self.box(panel + self.box('<p style="%s;font-size:30px;line-height:1.75;word-spacing:4px" dir="%s">%s</p>' % (fam, "rtl" if ar else "ltr", letters) + digits + self.box(samples, "margin-top:26px") + source, "flex:1;display:flex;flex-direction:column;min-width:0"), "display:flex;gap:56px;width:100%;height:100%")

    def steps(self, s):
        if s.get("steps"):
            return s["steps"]
        w = self.fonts["main"]["weights"]
        near = lambda n: min(w, key=lambda x: abs(x - n))  # noqa: E731
        return [{"role": self.L("r-" + k), "size": z, "weight": near(wt), "line": l, "sample": self.b.get("tagline") or self.name if k == "display" else self.L("s-" + k)}
                for k, z, wt, l in (("display", 96, 700, 1.25), ("title", 64, 700, 1.3), ("heading", 40, 700, 1.4), ("body", 28, 400, 1.7), ("caption", 22, 400, 1.6))]

    def type_scale(self, s):
        out = ""
        for i, st in enumerate(self.steps(s)):
            disp = "font-family:var(--nm-font-display);" if i < 2 else ""
            out += self.box('<div style="width:190px;flex:none"><p style="font-size:26px;font-weight:700">%s</p><p class="cap" dir="ltr" style="text-align:%s">%s / %s / %s</p></div><p style="%sflex:1;min-width:0;font-size:%dpx;font-weight:%d;line-height:%s">%s</p>' % (self.t(st["role"]), self.side, st["size"], st["weight"], st["line"], disp, st["size"], st["weight"], st["line"], self.t(st["sample"])),
                            "display:flex;gap:40px;align-items:center;padding:30px 0;border-top:2px solid %s" % (self.TITLE if not i else self.LINE))
        return self.box(out, "width:100%;align-self:center")

    def type_bilingual(self, s):
        lat = "font-family:'%s',var(--nm-font-body)" % self.face("latin")["css"]
        pair = self.box('<p dir="rtl" style="flex:1;font-size:64px;font-weight:700;line-height:1.4;text-align:right">%s</p>' % self.t(s["ar"]) + self.box("", "width:3px;align-self:stretch;background:%s" % self.on(self.P)) +
                        '<p dir="ltr" style="flex:1;font-size:58px;font-weight:700;line-height:1.3;text-align:left;%s">%s</p>' % (lat, htmllib.escape(s["en"])), "display:flex;flex-direction:row;gap:56px;align-items:center;background:%s;color:%s;border-radius:%dpx;padding:72px 60px;flex:1" % (self.P, self.on(self.P), self.r))
        rules = s.get("rules") or CATALOG["defaults"]["type-bilingual"][self.lang]
        return self.box(pair + self.box("".join(self.box(self.verdict(1, 30) + '<p style="font-size:28px;flex:1">%s</p>' % self.t(r), "display:flex;gap:16px;align-items:flex-start") for r in rules), "display:grid;grid-template-columns:1fr 1fr;gap:28px 56px"), "display:flex;flex-direction:column;gap:56px;width:100%;height:100%")

    # ---------- visual language ----------
    def graphic_element(self, s):
        items = s.get("items") or [{"kind": k, "name": self.L(k), "text": self.L(k + "-t")} for k in ("crop", "frame", "band")]
        n = len(items)
        w = (W - 24 * (n - 1)) // n
        out = ""
        for it in items:
            k, art, bg = it["kind"], "", self.P
            ink = self.on(bg)
            if k == "crop":
                art = self.mark(self.A if contrast(self.A, self.P) > 1.6 else mix(bg, ink, .2), 900, "position:absolute;inset-inline-start:-260px;top:120px")
            elif k == "frame":
                bg = self.SOFT
                art = self.mark(self.MP, w * .78, "") + '<p style="position:absolute;bottom:44px;font-size:30px;font-weight:700;color:%s">%s</p>' % (self.INK, self.t(self.name))
            elif k == "band":
                bg = self.PAPER
                art = self.box(self.tile("turned", w, 240, 120, self.A if contrast(self.A, self.DEEP) > 2 else self.on(self.DEEP)), "position:absolute;inset:auto 0 0;height:240px;background:%s;overflow:hidden" % self.DEEP) + self.box(self.logo("horizontal", bg, w * .6, 160), "margin-bottom:200px")
            else:
                bg = self.SOFT
                art = self.picture(it["src"], "width:%dpx;height:700px" % w)
            out += self.box(self.center(art, bg, "height:700px;width:%dpx;%s" % (w, "border:2px solid %s" % self.LINE if bg == self.PAPER else "")) + '<p style="font-size:32px;font-weight:700;margin-top:20px">%s</p>' % self.t(it["name"]) + '<p style="font-size:26px">%s</p>' % self.t(it["text"]), "width:%dpx" % w)
        return self.box(out, "display:flex;gap:24px;width:100%;align-self:center")

    def pattern(self, s):
        kinds = s.get("kinds") or ["turned", "bricks", "outline", "sparse"]
        looks = {"turned": (self.P, self.A if contrast(self.A, self.P) > 1.6 else self.on(self.P)), "bricks": (self.SOFT, self.P), "outline": (self.DEEP, mix(self.DEEP, "#FFFFFF", .55)), "sparse": (self.A if self.A != self.P else self.SOFT, self.DEEP)}
        cols = 1 if len(kinds) == 1 else 2
        rows = (len(kinds) + 1) // 2
        w, h = (W - 24 * (cols - 1)) // cols, (H - 24 * (rows - 1)) // rows
        out = ""
        for k in kinds:
            bg, fg = looks[k]
            out += self.box(self.tile(k, w, h, 108 if k != "sparse" else 130, fg, k == "outline") + self.box('<p style="font-size:24px;font-weight:700;color:%s">%s</p>' % (self.INK, self.L("p-outline" if k == "outline" else k)), "position:absolute;bottom:0;inset-inline-start:0;background:%s;padding:8px 22px" % self.PAPER), "position:relative;overflow:hidden;width:%dpx;height:%dpx;background:%s;border-radius:%dpx" % (w, h, bg, self.r))
        return self.box(out, "display:grid;grid-template-columns:repeat(%d,%dpx);gap:24px" % (cols, w))

    def photography(self, s):
        imgs = (s.get("images") or [])[:3]
        lists = "".join(self.box('<h3 style="font-size:34px;margin-bottom:%dpx">%s</h3>' % (18 if imgs else 30, self.L(k)) + "".join(self.box(self.verdict(g, 30) + '<p style="font-size:%dpx;flex:1">%s</p>' % (28 if imgs else 34, self.t(x)), "display:flex;gap:16px;align-items:flex-start;margin-bottom:%dpx" % (12 if imgs else 26)) for x in s[f]), "flex:1") for k, f, g in (("do", "do", 1), ("dont", "avoid", 0)))
        if not imgs:
            return self.box(lists, "display:flex;gap:72px;width:100%;align-self:center")
        n = len(imgs)
        return self.box(self.box("".join(self.picture(x, "flex:%s;min-width:0;height:520px;border-radius:%dpx" % ("1.6" if i == 0 and n > 1 else "1", self.r)) for i, x in enumerate(imgs)), "display:flex;gap:20px") + self.box(lists, "display:flex;gap:56px"), "display:flex;flex-direction:column;gap:44px;width:100%;align-self:center")

    def illustration(self, s):
        imgs = s["images"][:3]
        return self.box(self.box("".join(self.center('<img src="%s" alt="" style="width:100%%;height:100%%;object-fit:contain">' % self.uri(x), self.SOFT, "flex:1;min-width:0;height:600px;padding:40px") for x in imgs), "display:flex;gap:24px") +
                        self.box("".join(self.box(self.verdict(1, 30) + '<p style="font-size:28px;flex:1">%s</p>' % self.t(x), "display:flex;gap:16px") for x in s["rules"]), "display:grid;grid-template-columns:1fr 1fr;gap:20px 56px"), "display:flex;flex-direction:column;gap:44px;width:100%;align-self:center")

    def icons(self, s):
        names = s["names"][:18]
        st = s.get("stroke", 1.75)
        cols = 6 if len(names) > 12 else 4
        size = 96 if cols == 4 else 76
        cells = "".join(self.center(self.icon(n, size, self.INK if i % 5 else self.TITLE, st), self.SOFT, "aspect-ratio:1") for i, n in enumerate(names))
        g = 330
        lines = "".join('<path d="M%d 0V24M0 %dH24"/>' % (i, i) for i in range(25))
        big = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="%d" height="%d" style="display:block;flex:none"><g stroke="%s" stroke-width=".04" fill="none">%s</g><g fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round">%s</g></svg>' % (g, g, mix(self.PAPER, self.INK, .25), lines, self.TITLE, st, ICONS[names[0]])
        facts = "".join('<p style="font-size:26px;margin-bottom:10px">%s</p>' % self.t(x) for x in (self.L("grid24"), self.L("stroke", v=st), self.L("sizes")))
        return self.box(self.box(big + self.box(facts, "margin-top:28px"), "width:%dpx;flex:none" % g) + self.box(cells, "flex:1;display:grid;grid-template-columns:repeat(%d,1fr);gap:16px" % cols), "display:flex;gap:56px;width:100%;align-self:center;align-items:center")

    def grid(self, s):
        base = int(s.get("base", 8))
        tint = mix(self.PAPER, self.P, .2)

        def frame(w, h, n, m, gut, label):
            cw = (w - 2 * m - gut * (n - 1)) / n
            cols = "".join('<rect x="%.1f" y="%d" width="%.1f" height="%d" fill="%s"/>' % (m + i * (cw + gut), m, cw, h - 2 * m, tint) for i in range(n))
            return self.box('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" style="display:block"><rect x="1" y="1" width="%d" height="%d" fill="%s" stroke="%s" stroke-width="2"/>%s</svg>' % (w, h, w, h, w - 2, h - 2, self.PAPER, mix(self.PAPER, self.INK, .4), cols) +
                            '<p style="font-size:28px;font-weight:700;margin-top:16px">%s</p>' % label + self.cap(self.L("cols12", n=n) if n > 10 and self.rtl else self.L("cols", n=n)), "")
        steps = "".join(self.box(self.box("", "width:%dpx;height:%dpx;background:%s" % (base * k, base * k, self.P)) + '<p class="cap" dir="ltr">%d</p>' % (base * k), "display:flex;flex-direction:column;align-items:center;gap:12px") for k in (1, 2, 3, 4, 6, 8, 12))
        return self.box(self.box(frame(640, 360, 12, 32, 10, self.L("screen")) + frame(255, 360, 6, 22, 7, self.ltr("A4")) + frame(240, 240, 4, 20, 8, self.L("post")), "display:flex;justify-content:space-between;align-items:flex-end") +
                        self.box('<p style="font-size:28px;font-weight:700;margin-bottom:26px">%s</p>' % self.L("spacing") + self.box(steps, "display:flex;gap:56px;align-items:flex-end"), "border-top:2px solid %s;padding-top:32px" % self.LINE), "display:flex;flex-direction:column;gap:56px;width:100%;align-self:center")

    def motion(self, s):
        speeds = s.get("speeds") or [{"name": self.L(k), "ms": ms, "text": self.L(k + "-t")} for k, ms in (("fast", 120), ("base", 240), ("slow", 480))]
        top = max(x["ms"] for x in speeds)
        bars = "".join(self.box('<div style="width:300px;flex:none"><p style="font-size:34px;font-weight:700">%s</p><p class="cap">%s</p></div>' % (self.t(x["name"]), self.t(x["text"])) + self.box("", "width:%dpx;height:56px;background:%s;border-radius:%dpx" % (560 * x["ms"] / top, self.P, min(self.r, 28))) + '<p style="font-size:30px;white-space:nowrap">%s %s</p>' % (self.ltr(x["ms"]), self.L("ms")), "display:flex;gap:28px;align-items:center") for x in speeds)
        curves = ""
        for k, c in (("enter", (0, 0, .3, 1)), ("move", (.2, 0, .38, .9)), ("exit", (.4, .14, 1, 1))):
            n = 240
            p = [(c[0] * n, n - c[1] * n), (c[2] * n, n - c[3] * n)]
            curves += self.box('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 252 252" width="280" height="280" style="display:block"><path d="M0 0V240H240" fill="none" stroke="%s" stroke-width="2"/><path d="M0 240C%.1f %.1f %.1f %.1f 240 0" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/></svg>' % (mix(self.PAPER, self.INK, .4), *p[0], *p[1], self.P) +
                               '<p style="font-size:30px;font-weight:700;margin-top:14px">%s</p><p class="cap" dir="ltr" style="text-align:%s">%s</p>' % (self.L(k), self.side, ", ".join("%g" % v for v in c)), "")
        return self.box(self.box(bars, "display:flex;flex-direction:column;gap:34px") + self.box(curves, "display:flex;justify-content:space-between;border-top:2px solid %s;padding-top:40px" % self.LINE), "display:flex;flex-direction:column;gap:52px;width:100%;align-self:center")

    def charts(self, s):
        calm = mix(self.PAPER, self.P, .28)
        data = [42, 58, 51, 76, 64]
        bars = "".join('<rect x="%d" y="%d" width="76" height="%d" fill="%s"/><text x="%d" y="%d" text-anchor="middle" font-size="28" font-weight="700" fill="%s">%d</text>' % (20 + i * 104, 380 - v * 4, v * 4, self.P if v == 76 else calm, 58 + i * 104, 364 - v * 4, self.INK, v) for i, v in enumerate(data))
        a = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 530 390" width="530" height="390" style="display:block">%s<path d="M0 381H530" stroke="%s" stroke-width="2"/></svg>' % (bars, self.INK)
        pts = [(10, 300), (120, 250), (230, 268), (340, 170), (450, 92)]
        b = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 530 390" width="530" height="390" style="display:block"><path d="M0 381H530" stroke="%s" stroke-width="2"/><path d="M%s" fill="none" stroke="%s" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><circle cx="450" cy="92" r="13" fill="%s"/><text x="450" y="60" text-anchor="middle" font-size="30" font-weight="700" fill="%s">64</text></svg>' % (self.INK, "L".join("%d %d" % p for p in pts), self.P, self.P, self.INK)
        share, x, out = [(60, self.P), (25, self.A if self.A != self.P else self.scale["300"]), (15, self.DEEP)], 0, ""
        for v, c in share:
            w = 1200 * v / 100
            out += '<rect x="%.1f" y="0" width="%.1f" height="120" fill="%s"/><text x="%.1f" y="74" text-anchor="middle" font-size="36" font-weight="700" fill="%s">%d%%</text>' % (x, w, c, x + w / 2, self.on(c), v)
            x += w
        c = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" width="1200" height="120" style="display:block">%s</svg>' % out
        h = lambda k: '<p style="font-size:30px;font-weight:700;margin-bottom:24px">%s</p>' % self.L(k)  # noqa: E731
        return self.box(self.box(self.box(h("bars") + a, "") + self.box(h("trend") + b, ""), "display:flex;justify-content:space-between") + self.box(h("share") + c, ""), "display:flex;flex-direction:column;gap:64px;width:100%;align-self:center")

    # ---------- applications ----------
    def business_card(self, s):
        bg = self.P
        w, h = 810, 495
        front = self.box(self.mark(mix(bg, self.on(bg), .12), 620, "position:absolute;inset-inline-end:-180px;bottom:-170px") + self.box(self.logo("primary", bg, 380, 190), "position:relative"), "position:absolute;top:0;inset-inline-start:0;width:%dpx;height:%dpx;background:%s;border-radius:%dpx;overflow:hidden;display:flex;align-items:center;justify-content:center" % (w, h, bg, min(self.r, 20)))
        back = self.box(self.box('<div><p style="font-size:46px;font-weight:700;line-height:1.3">%s</p><p style="font-size:26px">%s</p></div>' % (self.t(self.contact["name"]), self.t(self.contact["role"])) + self.mark(self.MP, 84), "display:flex;justify-content:space-between;align-items:flex-start") +
                        self.box(self.lockup_contact(self.INK, 26, 16, self.TITLE), "display:flex;flex-direction:column;gap:12px"), "position:absolute;bottom:0;inset-inline-end:0;width:%dpx;height:%dpx;background:#FFFFFF;color:%s;border-radius:%dpx;padding:52px 56px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 18px 60px rgba(0,0,0,.18)" % (w, h, self.INK, min(self.r, 20)))
        return self.box(front + back, "position:relative;width:100%;height:880px")

    def letterhead(self, s):
        w = 608
        bar = mix("#FFFFFF", self.INK, .14)
        lines = "".join(self.box("", "height:10px;width:%d%%;background:%s;margin-bottom:%dpx" % (v, bar, 34 if v < 70 else 16)) for v in (40, 100, 100, 96, 62, 100, 98, 100, 55, 100, 70))
        sheet = self.box(self.logo("horizontal", "#FFFFFF", 190, 70) + self.box(lines, "margin-top:64px") + self.box("".join('<p style="font-size:15px;color:%s" data-nm-small>%s</p>' % (self.INK, self.t(r["text"])) for r in self.contact.get("rows", [])), "position:absolute;bottom:40px;inset-inline:60px;display:flex;justify-content:space-between;border-top:3px solid %s;padding-top:14px" % self.P), "position:relative;width:%dpx;height:860px;background:#FFFFFF;padding:60px;box-shadow:0 14px 50px rgba(0,0,0,.14)" % w)
        env = self.box(self.logo("horizontal", "#FFFFFF", 170, 62) + self.box("".join(self.box("", "height:10px;width:%dpx;background:%s" % (v, bar)) for v in (190, 220, 130)), "position:absolute;bottom:60px;inset-inline-end:70px;display:flex;flex-direction:column;gap:14px"), "position:relative;width:500px;height:250px;background:#FFFFFF;padding:36px;box-shadow:0 14px 50px rgba(0,0,0,.14)")
        flap = self.box(self.mark(self.A if contrast(self.A, self.P) > 1.6 else self.on(self.P), 110), "width:500px;height:250px;background:%s;display:flex;align-items:center;justify-content:center" % self.P)
        return self.box(sheet + self.box(flap + env + self.cap(self.L("envelope")), "display:flex;flex-direction:column;gap:30px"), "display:flex;justify-content:space-between;align-items:center;width:100%;align-self:center")

    def email_signature(self, s):
        sig = self.box(self.box(self.mark(self.on(self.P), 110), "width:200px;height:200px;background:%s;border-radius:%dpx;display:flex;align-items:center;justify-content:center;flex:none" % (self.P, self.r)) + self.box('<p style="font-size:40px;font-weight:700;line-height:1.3">%s</p><p style="font-size:26px;margin-bottom:16px">%s</p>' % (self.t(self.contact["name"]), self.t(self.contact["role"])) + self.lockup_contact(self.INK, 24, 12, self.TITLE), "display:flex;flex-direction:column;gap:6px"), "display:flex;gap:40px;align-items:center")
        head = self.box('<p style="font-size:26px;font-weight:700">%s</p>' % self.L("new-message"), "background:%s;padding:20px 48px;color:%s" % (self.DEEP, self.on(self.DEEP)))
        bar = mix("#FFFFFF", self.INK, .12)
        return self.box(head + self.box("".join(self.box("", "height:16px;width:%d%%;background:%s;margin-bottom:22px" % (v, bar)) for v in (30, 92, 86, 48)) + '<p style="font-size:28px;margin:34px 0 34px">%s</p>' % self.L("regards") + sig, "padding:56px 48px 64px"), "width:100%%;align-self:center;background:#FFFFFF;border-radius:%dpx;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.16)" % self.r)

    def icon_tile(self, size, bg=None, r=None):
        bg = bg or self.P
        fg = self.A if contrast(self.A, bg) >= 3 else self.on(bg)
        return self.box(self.mark(fg, size * .52), "width:%dpx;height:%dpx;flex:none;border-radius:%.1fpx;background:%s;display:flex;align-items:center;justify-content:center" % (size, size, size * .225 if r is None else r, bg))

    def app_icon(self, s):
        small = "".join(self.box(self.icon_tile(n) + '<p class="cap" dir="ltr">%d</p>' % n, "display:flex;flex-direction:column;align-items:center;gap:18px") for n in (180, 64, 32, 16))
        return self.box(self.icon_tile(560) + self.box(small, "display:flex;flex-direction:column;gap:38px;align-items:center"), "display:flex;gap:150px;align-items:center;justify-content:center;width:100%;height:100%")

    def social(self, s):
        posts = s["posts"][:3]
        n = len(posts)
        size = {1: 720, 2: 580, 3: 384}[n]
        z = size / 384
        out = ""
        for i, p in enumerate(posts):
            bg = (self.P, self.SOFT, self.DEEP)[i]
            ink = self.INK if i == 1 else self.on(bg)
            art = self.mark((self.A if contrast(self.A, self.P) > 1.6 else mix(bg, ink, .2)) if i == 0 else mix(bg, self.P, .12) if i == 1 else mix(bg, "#FFFFFF", .12), size * (1 if i == 0 else 1.3), "position:absolute;inset-inline-end:-%dpx;bottom:-%dpx" % (size * (.42 if i == 0 else .4), size * (.42 if i == 0 else .4)))
            if p.get("image"):
                art = self.picture(p["image"], "position:absolute;inset:0;width:100%;height:100%") + self.box("", "position:absolute;inset:0;background:%s;opacity:.55" % self.DEEP)
                ink = "#FFFFFF"
            words = self.box('<p style="font-size:%dpx;font-weight:700;line-height:1.35">%s</p>' % (44 * z ** .8, self.t(p["headline"])) + ('<p style="font-size:%dpx;margin-top:8px;line-height:1.5">%s</p>' % (24 * z ** .6, self.t(p["text"])) if p.get("text") else ""), "position:relative;width:86%")
            out += self.box(self.box(art + words, "position:relative;overflow:hidden;width:%dpx;height:%dpx;background:%s;color:%s;padding:%dpx;border-radius:%dpx" % (size, size * 1.25, bg, ink, 34 * z, self.r)), "")
        head = self.box(self.icon_tile(120, r=60) + self.box('<p style="font-size:38px;font-weight:700;line-height:1.3">%s</p>' % self.t(self.name) + (self.cap(self.b["tagline"]) if self.b.get("tagline") else ""), ""), "display:flex;gap:28px;align-items:center")
        return self.box(head + self.box(out, "display:flex;gap:24px"), "display:flex;flex-direction:column;gap:48px;align-self:center")

    def website(self, s):
        btn = lambda z: '<p style="display:inline-block;background:%s;color:%s;font-weight:700;font-size:%dpx;padding:%dpx %dpx;border-radius:%dpx;line-height:1.4">%s</p>' % (self.P, self.on(self.P), 26 * z, 14 * z, 34 * z, min(self.r, 30), self.t(s["cta"]))  # noqa: E731
        art = lambda z, st: self.mark(self.MP, z, st)  # noqa: E731
        nav = "".join('<p style="font-size:22px">%s</p>' % self.t(x) for x in s["nav"])
        dots = "".join(self.box("", "width:14px;height:14px;border-radius:7px;background:%s" % mix(self.DEEP, "#FFFFFF", .4)) for _ in range(3))
        desk = self.box(self.box(dots, "display:flex;gap:10px;padding:16px 24px;background:%s;direction:ltr" % self.DEEP) +
                        self.box(self.logo("horizontal", "#FFFFFF", 150, 48) + self.box(nav, "display:flex;gap:36px"), "display:flex;justify-content:space-between;align-items:center;padding:26px 44px") +
                        self.box(art(460, "position:absolute;inset-inline-end:-70px;top:60px") + self.box('<p style="font-size:62px;font-weight:700;line-height:1.25;font-family:var(--nm-font-display)">%s</p><p style="font-size:26px;margin:16px 0 30px">%s</p>%s' % (self.t(s["headline"]), self.t(s["text"]), btn(1)), "width:520px;position:relative"), "position:relative;overflow:hidden;height:500px;background:%s;padding:70px 44px" % self.SOFT),
                        "width:1010px;background:#FFFFFF;color:%s;border-radius:%dpx;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.2);position:absolute;top:0;inset-inline-start:0" % (self.INK, max(self.r, 12)))
        phone = self.box(self.box(self.box(self.logo("horizontal", "#FFFFFF", 110, 36) + self.icon("menu", 30, self.INK, 2), "display:flex;justify-content:space-between;align-items:center;padding:26px 22px;background:#FFFFFF") +
                         self.box('<p style="font-size:40px;font-weight:700;line-height:1.3;font-family:var(--nm-font-display)">%s</p><p style="font-size:22px;margin:10px 0 22px">%s</p>%s' % (self.t(s["headline"]), self.t(s["text"]), btn(.9)) + art(260, "position:absolute;inset-inline-end:-60px;bottom:-40px"), "position:relative;overflow:hidden;height:560px;padding:30px 22px;background:%s" % self.SOFT), "border-radius:34px;overflow:hidden;background:#FFFFFF;height:100%%;color:%s" % self.INK),
                         "position:absolute;bottom:0;inset-inline-end:0;width:330px;height:670px;background:%s;border-radius:46px;padding:12px;box-shadow:0 18px 60px rgba(0,0,0,.3)" % self.DEEP)
        return self.box(desk + phone, "position:relative;width:100%;height:860px;align-self:center")

    def presentation(self, s):
        w, h = 588, 331
        base = "position:relative;overflow:hidden;width:%dpx;height:%dpx;border-radius:%dpx;" % (w, h, min(self.r, 14))
        a = self.box(self.mark(mix(self.P, self.on(self.P), .14), 420, "position:absolute;inset-inline-end:-120px;bottom:-130px") + self.logo("horizontal", self.P, 130, 44) + '<p style="position:absolute;bottom:36px;inset-inline-start:40px;width:400px;font-size:42px;font-weight:700;line-height:1.3;font-family:var(--nm-font-display)">%s</p>' % self.t(s["headline"]), base + "background:%s;color:%s;padding:36px 40px" % (self.P, self.on(self.P)))
        b = self.box('<p style="font-size:36px;font-weight:700;line-height:1.45">%s</p>' % self.t(s["point"]) + self.box(self.mark(self.MP, 40), "position:absolute;bottom:32px;inset-inline-start:40px"), base + "background:%s;padding:44px 40px;border:2px solid %s" % (self.PAPER, self.LINE))
        c = self.box('<p style="font-size:132px;font-weight:700;line-height:1.45;color:%s">%s</p><p style="font-size:28px">%s</p>' % (self.TITLE, self.ltr(s["number"]["value"]), self.t(s["number"]["label"])), base + "background:%s;display:flex;flex-direction:column;justify-content:center;padding:0 40px" % self.SOFT)
        d = self.box(self.logo("primary", self.DEEP, 260, 120), base + "background:%s;display:flex;align-items:center;justify-content:center" % self.DEEP)
        return self.box(a + b + c + d, "display:grid;grid-template-columns:%dpx %dpx;gap:24px;align-self:center" % (w, w))

    def signage(self, s):
        wall = mix(self.PAPER, self.INK, .12)
        glass = mix(wall, self.INK, .2)
        sign = self.box(self.logo("horizontal", self.P, 420, 110), "width:700px;height:190px;background:%s;display:flex;align-items:center;justify-content:center" % self.P)
        panes = "".join(self.box("", "flex:1;background:%s" % glass) for _ in range(3))
        facade = self.box(sign + self.box(panes, "display:flex;gap:14px;width:700px;height:400px;margin-top:30px"), "width:760px;height:760px;background:%s;display:flex;flex-direction:column;align-items:center;justify-content:flex-end" % wall)
        rows = "".join(self.box(self.icon(d["icon"], 48, self.on(self.DEEP), 2.25) + '<p style="font-size:36px;font-weight:700">%s</p>' % self.t(d["text"]), "display:flex;gap:22px;align-items:center") for d in s["directions"])
        totem = self.box(self.mark(self.A if contrast(self.A, self.DEEP) > 3 else self.on(self.DEEP), 96) + self.box(rows, "display:flex;flex-direction:column;gap:40px"), "width:340px;height:760px;background:%s;color:%s;padding:52px 40px;display:flex;flex-direction:column;justify-content:space-between" % (self.DEEP, self.on(self.DEEP)))
        return self.box(self.box(facade + self.cap(self.L("facade"), style="margin-top:16px"), "") + self.box(totem + self.cap(self.L("totem"), style="margin-top:16px"), ""), "display:flex;justify-content:space-between;width:100%;align-self:center")

    def merch(self, s):
        tote_bg = self.PAPER if lum(self.PAPER) < .97 else "#F3F1EC"
        tote = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 660" width="460" height="660" style="display:block;position:absolute;inset:0"><path d="M130 190V110a100 100 0 0 1 200 0V190" fill="none" stroke="%s" stroke-width="20"/><path d="M30 180H430L450 650H10Z" fill="%s"/></svg>' % (mix(tote_bg, self.INK, .25), tote_bg)
        tote = self.box(tote + self.box(self.mark(self.MP, 190), "position:absolute;top:310px;left:135px"), "position:relative;width:460px;height:660px")
        fg = self.A if contrast(self.A, self.P) >= 3 else self.on(self.P)
        cup = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400" style="display:block;position:absolute;inset:0"><path d="M30 60H270L240 400H60Z" fill="%s"/><path d="M16 24H284V66H16Z" fill="%s"/></svg>' % (self.P, self.DEEP)
        cup = self.box(cup + self.box(self.mark(fg, 110), "position:absolute;top:170px;left:95px"), "position:relative;width:300px;height:400px")
        badge = self.box(self.box("", "width:80px;height:16px;border-radius:8px;background:%s;margin:0 auto 26px" % mix(self.PAPER, self.INK, .3)) + self.logo("horizontal", "#FFFFFF", 150, 60, style="margin:0 auto") + (self.box('<p style="font-size:26px;font-weight:700;line-height:1.4">%s</p><p style="font-size:22px">%s</p>' % (self.t(self.contact["name"]), self.t(self.contact["role"])), "margin-top:60px;text-align:center") if self.contact.get("name") else ""), "width:280px;height:400px;background:#FFFFFF;color:%s;border-bottom:26px solid %s;border-radius:%dpx;padding-top:26px;overflow:hidden" % (self.INK, self.P, max(12, min(self.r, 24))))
        item = lambda art, k: self.box(art + self.cap(self.L(k), self.INK, "text-align:center;margin-top:22px"), "")  # noqa: E731
        return {"bleed": self.box(item(tote, "tote") + item(cup, "cup") + item(badge, "badge"), "display:flex;gap:70px;align-items:flex-end"), "bg": mix(self.PAPER, self.P, .16)}

    def mockup(self, s):
        return self.full(self.picture(s["image"], "position:absolute;inset:0;width:1920px;height:1080px", s["caption"]) + '<p style="position:absolute;bottom:0;inset-inline-start:0;background:%s;color:%s;font-size:28px;padding:22px 48px">%s</p>' % (self.PAPER, self.INK, self.t(s["caption"])), self.DEEP)

    # ---------- finish ----------
    def files_(self, s):
        items = s.get("items") or CATALOG["defaults"]["files"][self.lang]
        head = "".join('<th style="text-align:start">%s</th>' % self.L(k) for k in ("file", "format", "when"))
        body = "".join('<tr><td style="text-align:start"><b>%s</b></td><td style="text-align:start">%s</td><td style="text-align:start">%s</td></tr>' % (self.t(i["name"]), self.ltr(i["format"]), self.t(i["use"])) for i in items)
        return self.box('<table class="gt big" style="width:100%%"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>' % (head, body) + self.box(self.icon("folder-open", 52, self.on(self.P)) + self.box(self.cap(self.L("location"), self.on(self.P)) + '<p style="font-size:32px;font-weight:700">%s</p>' % self.t(s["location"]), ""), "display:flex;gap:28px;align-items:center;background:%s;color:%s;border-radius:%dpx;padding:32px 40px" % (self.P, self.on(self.P), self.r)), "display:flex;flex-direction:column;gap:56px;width:100%;align-self:center")

    def checklist(self, s):
        items = s.get("items") or CATALOG["defaults"]["checklist"][self.lang]
        return self.box("".join(self.box(self.box("", "width:44px;height:44px;flex:none;border:4px solid %s;border-radius:%dpx" % (self.TITLE, min(self.r, 10))) + '<p style="font-size:34px;flex:1">%s</p>' % self.t(x), "display:flex;gap:30px;align-items:center;padding:%dpx 0;border-top:2px solid %s" % (24 if len(items) > 6 else 32, self.TITLE if not i else self.LINE)) for i, x in enumerate(items)), "width:100%;align-self:center")

    def governance(self, s):
        top = "".join(self.box(self.cap(self.L(k)) + '<p style="font-size:30px;font-weight:500;margin-top:8px">%s</p>' % self.t(s[f]), "flex:1;border-top:2px solid %s;padding-top:20px" % self.TITLE) for k, f in (("owner", "owner"), ("needs", "approval"), ("free", "free")))
        head = "".join('<th style="text-align:start">%s</th>' % self.L(k) for k in ("version", "date", "change"))
        body = "".join('<tr><td style="text-align:start"><b>%s</b></td><td style="text-align:start">%s</td><td style="text-align:start">%s</td></tr>' % (self.ltr(v["version"]), self.ltr(v["date"]), self.t(v["note"])) for v in s["versions"])
        return self.box(self.box(top, "display:flex;gap:40px") + self.box('<h3 style="font-size:34px;margin-bottom:22px">%s</h3><table class="gt big" style="width:100%%"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>' % (self.L("history"), head, body), ""), "display:flex;flex-direction:column;gap:80px;width:100%;align-self:center")

    def closing(self, s):
        bg = self.DEEP
        ink = self.on(bg)
        return self.full(self.mark(mix(bg, ink, .08), 1100, "position:absolute;inset-inline-end:-160px;bottom:-240px") +
                         self.box(self.logo("primary", bg, 520, 230) + self.box('<h2 style="font-size:96px;line-height:1.3">%s</h2><p style="font-size:40px;margin-top:18px">%s</p>' % (self.t(s.get("title") or self.L("ask")), self.t(s["text"])), ""), "position:absolute;inset:110px 120px 110px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start"), bg, ink)

    # ---------- the page ----------
    def title_of(self, s):
        own = s.get("heading") or (s.get("title") if s["type"] == "divider" else None)
        if s["type"] == "typeface" and not own:
            f = self.face(s.get("font", "main"))
            return f.get("name") or f["family"]
        return own or TYPES[s["type"]]["title"][self.lang]

    def page(self, s):
        """One <section>: the title rail and the specimen, or a full page."""
        kind = s["type"]
        name = {"logo": "logo_", "files": "files_"}.get(kind, kind.replace("-", "_"))
        made = getattr(self, name)(s)
        foot = "%s: %s" % (self.name, self.L("guide"))
        if isinstance(made, dict) and "full" in made:
            num = "" if kind in ("cover", "closing", "mockup") else '<p class="no" style="position:absolute;top:96px;inset-inline-end:96px">%d</p>' % self.number
            return '<section class="slide g-full" data-type="%s" style="background:%s;color:%s">%s%s</section>' % (kind, made["bg"], made["ink"], made["full"], num)
        text = s.get("rail")
        if text is None:
            text = s.get("note") if kind == "typeface" else s.get("text") if kind == "logo-construction" else TYPES[kind]["text"][self.lang]
        bleed = isinstance(made, dict)
        canvas = made["bleed"] if bleed else made
        rail = '<aside class="rail"><p class="sec">%s</p><h2>%s</h2>%s<div class="foot"><span>%s</span><span class="no">%d</span></div></aside>' % (self.t(self.chapter), self.t(self.title_of(s)), "<p>%s</p>" % self.t(text) if text else "", self.t(foot), self.number)
        style = ' style="background:%s"' % made["bg"] if bleed else ""
        ticks = '<i class="tick a"></i><i class="tick b"></i><i class="tick c"></i><i class="tick d"></i>' if self.look == "grid" and not bleed else ""
        return '<section class="slide g" data-type="%s">%s<div class="canvas%s"%s>%s%s</div></section>' % (kind, rail, " bleed" if bleed else "", style, ticks, canvas)

    def css(self):
        bold = self.look == "bold"
        rail_bg = self.P if bold else self.PAPER
        rail_ink = self.on(rail_bg)
        rail_title = rail_ink if bold else self.TITLE
        rail_muted = rail_ink if bold else self.MUTED
        edge = "" if bold else "border-inline-end:2px solid %s;" % self.LINE
        return """
:root{--nm-paper:%(paper)s;--nm-ink:%(ink)s;--nm-muted:%(muted)s;--nm-accent:%(p)s;--nm-line:%(line)s;--nm-font-body:%(body)s;--nm-font-display:%(display)s}
.slide,.slide *{box-sizing:border-box;margin:0;padding:0}
.slide{font-family:var(--nm-font-body);font-size:28px;line-height:1.6;background:%(paper)s;color:%(ink)s}
.slide h1,.slide h2,.slide h3{font-family:var(--nm-font-display);line-height:1.35;font-weight:700}
.slide h1,.slide h2,.slide h3{text-wrap:balance}
.slide b{font-weight:700}
.cap{font-size:22px;line-height:1.5;color:%(muted)s}
.rail{position:absolute;inset-block:0;inset-inline-start:0;width:540px;padding:96px 52px 72px;padding-inline-start:88px;background:%(rail_bg)s;color:%(rail_ink)s;display:flex;flex-direction:column;%(edge)s}
.rail .sec{font-size:24px;color:%(rail_muted)s}
.rail h2{font-size:58px;line-height:1.28;color:%(rail_title)s;margin:14px 0 30px}
.rail>p:not(.sec){font-size:27px;line-height:1.75}
.rail .foot{margin-top:auto;display:flex;justify-content:space-between;gap:20px;font-size:22px;color:%(rail_muted)s}
.canvas{position:absolute;inset-block:0;inset-inline-end:0;width:1380px;padding:96px 90px;display:flex;align-items:stretch}
.canvas.bleed{align-items:center;justify-content:center;padding:0}
.tick{position:absolute;width:30px;height:30px;border:0 solid %(ink)s}
.tick.a{top:40px;left:40px;border-width:2px 0 0 2px}.tick.b{top:40px;right:40px;border-width:2px 2px 0 0}
.tick.c{bottom:40px;left:40px;border-width:0 0 2px 2px}.tick.d{bottom:40px;right:40px;border-width:0 2px 2px 0}
.no{font-size:24px;font-weight:700}
.gt{border-collapse:collapse;font-size:22px;line-height:1.35}
.gt th,.gt td{border:2px solid %(line)s;padding:10px 12px;text-align:center;vertical-align:middle}
.gt th{font-weight:700}
.gt.big{font-size:28px}.gt.big th,.gt.big td{border-width:0 0 2px;padding:22px 12px}
.gt.big thead th{border-color:%(title)s;font-size:24px;color:%(muted)s}
""" % dict(paper=self.PAPER, ink=self.INK, muted=self.MUTED, p=self.P, line=self.LINE, body=self.stack["body"], display=self.stack["display"], rail_bg=rail_bg, rail_ink=rail_ink, rail_title=rail_title, rail_muted=rail_muted, edge=edge, title=self.TITLE)
