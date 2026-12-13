#!/usr/bin/env python3
"""Brand guidelines: from one brand.json to a guide as HTML, PDF and an editable PowerPoint.

    python3 guidelines.py types                      every slide type, by chapter
    python3 guidelines.py types logo-clear-space     one type: what it shows and its fields
    python3 guidelines.py init DIR --set standard    write DIR/brand.json to fill in
    python3 guidelines.py check brand.json           list everything missing or wrong
    python3 guidelines.py build brand.json --out guide.html --pdf guide.pdf --pptx guide.pptx [--shots DIR]
    python3 guidelines.py docs                       rewrite references/guideline-slides.md from the catalog

Where things are:
    assets/guidelines/catalog.json     every slide type, its fields, its default words (Arabic and English)
    references/guidelines.md           the workflow
    references/guideline-slides.md     the catalog as a readable page
    scripts/guideline_slides.py        how each slide is drawn
    examples/brand-guidelines/         a complete guide for a fictional brand
"""
import argparse
import base64
import difflib
import html as htmllib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import brand_fonts  # noqa: E402
import mark_grid  # noqa: E402
from guideline_slides import CATALOG, ICONS, PICTURES, ROOT, TYPES, Guide, contrast, flat, simple  # noqa: E402

SETS = {"essential": ("core",), "standard": ("core", "recommended"), "full": ("core", "recommended", "optional")}
NEEDS_MARK = {"logo-construction", "graphic-element", "pattern", "app-icon"}
NEEDS_CONTACT = {"business-card": ("name", "role", "rows"), "letterhead": ("rows",), "email-signature": ("name", "role", "rows")}
ITEM_KEYS = {"values": "name text", "purpose": "name text", "how-to": "name text", "personality": "name text", "audience": "name text", "voice": "name say avoid",
             "logo-min-size": "version print screen", "color-balance": "color pct", "files": "name format use", "graphic-element": "kind name text"}
PLACEHOLDER = re.compile(r"⟨[^⟩]*⟩|\b(?:TODO|TBD|lorem ipsum)\b", re.I)
PLEX = {"family": "IBM Plex Sans Arabic", "source": "Google Fonts", "license": "SIL Open Font License 1.1",
        "files": {w: str(ROOT / "assets" / "fonts" / ("IBMPlexSansArabic-%s.ttf" % n)) for w, n in (("400", "Regular"), ("500", "Medium"), ("700", "Bold"))}}


# ---------- types, init, docs ----------
def cmd_types(args):
    if args.type:
        s = TYPES.get(args.type) or sys.exit("No slide type %r. Close: %s" % (args.type, ", ".join(difflib.get_close_matches(args.type, TYPES, 3, 0.3)) or "run `types`"))
        print("%s: %s / %s (%s)\n\nOn the slide:" % (s["id"], s["title"]["en"], s["title"]["ar"], s["level"]))
        print("\n".join("  - " + x for x in s["shows"]) + "\n\nWhy: " + s["why"])
        if s["skip"]:
            print("Leave it out when: " + s["skip"])
        print("\nFields:" if s["fields"] else "\nFields: none, it is drawn from the brand's own files.")
        for f in s["fields"]:
            print("  %s%s: %s" % (f["name"], " (required)" if f["required"] else "", f["put"]))
        return 0
    for c in CATALOG["chapters"]:
        print("\n%s / %s" % (c["en"], c["ar"]))
        for s in CATALOG["slides"]:
            if s["chapter"] == c["id"]:
                print("  %-20s %-12s %s" % (s["id"], s["level"], s["shows"][0]))
    return 0


def cmd_init(args):
    out = pathlib.Path(args.dir) / "brand.json"
    if out.exists():
        sys.exit("%s exists already; it was not changed." % out)
    slides = []
    for c in CATALOG["chapters"]:
        group = [s for s in CATALOG["slides"] if s["chapter"] == c["id"] and s["level"] in SETS[args.set]]
        if c["id"] not in ("start", "finish") and group and args.set != "essential":
            slides.append({"type": "divider", "title": c[args.lang]})
        for s in group:
            if s["id"] != "divider":
                slides.append({"type": s["id"], **{f["name"]: f["sample"] for f in s["fields"] if f["required"]}})
    brand = {
        "lang": args.lang, "name": {"ar": "⟨Arabic name⟩", "en": "⟨English name⟩"}, "tagline": "⟨tagline, or delete this line⟩",
        "year": "⟨year⟩", "version": "1.0", "look": "clean", "corners": "square",
        "logos": {"primary": {"light": "⟨logo for light backgrounds.svg⟩", "dark": "⟨logo for dark backgrounds.svg⟩"},
                  "horizontal": {"light": "⟨.svg, or delete⟩", "dark": "⟨.svg, or delete⟩"}, "mark": "⟨mark alone, one colour.svg⟩"},
        "colors": {"palette": [{"name": "⟨colour name⟩", "role": r, "hex": "⟨#RRGGBB⟩", "use": "⟨where it is used⟩"} for r in ("primary", "accent", "dark", "light")]},
        "fonts": {"main": {"family": "⟨font family⟩", "google": True, "source": "⟨where it comes from⟩", "license": "⟨its licence⟩"}},
        "contact": {"name": "⟨person on the sample card⟩", "role": "⟨role⟩", "rows": [{"icon": "phone", "text": "⟨phone⟩"}, {"icon": "mail", "text": "⟨email⟩"}, {"icon": "globe", "text": "⟨website⟩"}]},
        "slides": slides}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(brand, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote %s: %d slides. Replace every ⟨…⟩, delete what the brand does not need, then run `check`." % (out, len(slides)))
    return 0


def docs():
    n = {k: sum(s["level"] == k for s in CATALOG["slides"]) for k in CATALOG["levels"]}
    o = ["# Every slide a brand guide can have", "",
         "<!-- Written by `python3 scripts/guidelines.py docs` from assets/guidelines/catalog.json. Edit the catalog, not this page. -->", "",
         "A guide has no fixed number of slides. Pick the types the brand needs, in the order you want, and list them in `slides` in `brand.json`. A type can appear more than once.", "",
         "| Level | Meaning | Types |", "|---|---|---|"]
    o += ["| %s | %s | %d |" % (k, v, n[k]) for k, v in CATALOG["levels"].items()]
    o += ["", "Every slide also takes `heading` (its own title) and `rail` (its own text beside the drawing; an empty string removes it).", "", "## At a glance", ""]
    for c in CATALOG["chapters"]:
        o.append("- **%s (%s):** %s" % (c["en"], c["ar"], ", ".join("[%s](#%s)" % (s["title"]["en"], s["id"]) for s in CATALOG["slides"] if s["chapter"] == c["id"])))
    for c in CATALOG["chapters"]:
        o += ["", "## %s (%s)" % (c["en"], c["ar"])]
        for s in CATALOG["slides"]:
            if s["chapter"] != c["id"]:
                continue
            o += ["", "### %s" % s["id"], "", "**%s** (%s), %s." % (s["title"]["en"], s["title"]["ar"], s["level"]), "", "On the slide:", ""] + ["- " + x for x in s["shows"]] + ["", s["why"]]
            if s["skip"]:
                o += ["", "Leave it out when: " + s["skip"]]
            o += [""]
            if s["fields"]:
                o += ["| Field | Required | What to put in it |", "|---|---|---|"] + ["| `%s` | %s | %s |" % (f["name"], "yes" if f["required"] else "no", f["put"]) for f in s["fields"]]
            else:
                o += ["Nothing to write: it is drawn from the brand's own files."]
    return "\n".join(o) + "\n"


def cmd_docs(args):
    (ROOT / "references" / "guideline-slides.md").write_text(docs(), encoding="utf-8")
    print("wrote references/guideline-slides.md")
    return 0


# ---------- reading and checking ----------
def load(path):
    try:
        return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        sys.exit("guidelines.py: no file %s" % path)
    except json.JSONDecodeError as e:
        sys.exit("guidelines.py: %s is not valid JSON: line %d, %s" % (path, e.lineno, e.msg))


def problems(b, base):
    """Everything wrong with a brand.json, in one list."""
    out = []
    bad = out.append

    def walk(v, where):
        if isinstance(v, dict):
            for k, x in v.items():
                walk(x, where + "." + k if where else k)
        elif isinstance(v, list):
            for i, x in enumerate(v):
                walk(x, "%s[%d]" % (where, i))
        elif isinstance(v, str) and (PLACEHOLDER.search(v) or (not v.strip() and not where.endswith("rail"))):
            bad("%s is %s" % (where, "empty" if not v.strip() else "still a placeholder: " + v))
    walk(b, "")
    if out:
        return out

    def file(name, where):
        p = pathlib.Path(str(name)).expanduser()
        p = p if p.is_absolute() else pathlib.Path(base) / p
        if not p.is_file():
            bad("%s: no file %s" % (where, name))
        elif p.suffix.lower() not in PICTURES:
            bad("%s: %s is not an SVG, PNG, JPG or WebP" % (where, name))
        else:
            return p

    lang = b.get("lang", "ar")
    if lang not in ("ar", "en"):
        bad("lang must be ar or en")
    for k in ("ar", "en"):
        if not (b.get("name") or {}).get(k):
            bad("name.%s is missing" % k)
    for k in ("year", "version"):
        if not b.get(k):
            bad("%s is missing" % k)
    for k, allowed in (("look", ("clean", "bold", "grid")), ("corners", ("square", "soft", "round"))):
        if b.get(k, allowed[0]) not in allowed:
            bad("%s must be one of: %s" % (k, ", ".join(allowed)))
    logos = b.get("logos") or {}
    if not (logos.get("primary") or {}).get("light"):
        bad("logos.primary.light is missing")
    for k, v in logos.items():
        if k == "mark":
            p = file(v, "logos.mark")
            if p and p.suffix.lower() != ".svg":
                bad("logos.mark must be an SVG: it is recoloured and repeated")
            elif p and not simple(flat(p.read_text(encoding="utf-8"))):
                bad("logos.mark must be plain one-colour shapes: no <image>, <text>, <use>, masks or gradients. Export it again as outlined paths")
        elif k not in ("primary", "horizontal", "vertical"):
            bad("logos.%s: the versions are primary, horizontal, vertical and mark" % k)
        else:
            for t, f in v.items():
                file(f, "logos.%s.%s" % (k, t))
    palette = (b.get("colors") or {}).get("palette") or []
    for i, c in enumerate(palette):
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", c.get("hex", "")):
            bad("colors.palette[%d].hex must look like #1A2B3C" % i)
        if not c.get("name"):
            bad("colors.palette[%d].name is missing" % i)
    if sum(c.get("role") == "primary" for c in palette) != 1:
        bad("colors.palette needs exactly one colour with the role primary")
    if b.get("colors", {}).get("scale") and any(not re.fullmatch(r"#[0-9A-Fa-f]{6}", v) for v in b["colors"]["scale"].values()):
        bad("colors.scale values must look like #1A2B3C")
    names = [c.get("name") for c in palette]
    contact = b.get("contact") or {}
    for i, r in enumerate(contact.get("rows", [])):
        icon(r.get("icon", "phone"), "contact.rows[%d]" % i, bad)
    slides = b.get("slides") or []
    if not slides:
        bad("slides is empty")
    for i, s in enumerate(slides, 1):
        kind = s.get("type")
        where = "slide %d (%s)" % (i, kind)
        if kind not in TYPES:
            bad("%s: no such type. Close: %s" % (where, ", ".join(difflib.get_close_matches(str(kind), TYPES, 3, 0.3)) or "run `types`"))
            continue
        known = {f["name"] for f in TYPES[kind]["fields"]} | {"type", "heading", "rail"}
        for k in s:
            if k not in known:
                bad("%s: unknown field %r. It takes: %s" % (where, k, ", ".join(sorted(known - {"type"}))))
        for f in TYPES[kind]["fields"]:
            if f["required"] and not s.get(f["name"]):
                bad("%s: %s is missing. %s" % (where, f["name"], f["put"]))
        for j, it in enumerate(s.get("items") or []):
            if isinstance(it, dict):
                for k in ITEM_KEYS.get(kind, "").split():
                    if it.get(k) in (None, ""):
                        bad("%s: items[%d].%s is missing" % (where, j, k))
                if it.get("icon"):
                    icon(it["icon"], where, bad)
        if kind in NEEDS_MARK and not logos.get("mark"):
            bad("%s needs logos.mark" % where)
        for k in NEEDS_CONTACT.get(kind, ()):
            if not contact.get(k):
                bad("%s needs contact.%s" % (where, k))
        for k in ("image",):
            if s.get(k):
                file(s[k], where)
        for x in s.get("images") or []:
            file(x, where)
        for x in s.get("posts") or []:
            if not x.get("headline"):
                bad("%s: a post has no headline" % where)
            if x.get("image"):
                file(x["image"], where)
        for x in s.get("names") or []:
            icon(x, where, bad)
        for x in s.get("directions") or []:
            icon(x.get("icon", ""), where, bad)
        if kind == "color-balance" and s.get("items"):
            for it in s["items"]:
                if it.get("color") not in names:
                    bad("%s: %r is not a palette colour (%s)" % (where, it.get("color"), ", ".join(map(str, names))))
            if sum(it.get("pct", 0) for it in s["items"]) != 100:
                bad("%s: the shares add up to %s, not 100" % (where, sum(it.get("pct", 0) for it in s["items"])))
        if kind == "logo-min-size":
            for it in s.get("items") or []:
                if it.get("version") != "mark" and it.get("version") not in logos or it.get("version") == "mark" and not logos.get("mark"):
                    bad("%s: there is no logo version %r" % (where, it.get("version")))
                if not isinstance(it.get("screen"), (int, float)):
                    bad("%s: `screen` is a number of pixels" % where)
        if kind == "graphic-element":
            for it in s.get("items") or []:
                if it.get("kind") not in ("crop", "frame", "band", "file"):
                    bad("%s: kind must be crop, frame, band or file" % where)
                elif it["kind"] == "file":
                    file(it.get("src", ""), where)
        if kind == "pattern" and set(s.get("kinds") or []) - {"turned", "bricks", "outline", "sparse"}:
            bad("%s: kinds are turned, bricks, outline, sparse" % where)
        if kind == "typeface" and s.get("font", "main") not in {"main", "latin", *(b.get("fonts") or {})}:
            bad("%s: fonts.%s is not in brand.json" % (where, s["font"]))
    return out


def icon(name, where, bad):
    if name not in ICONS:
        bad("%s: no icon %r. Close: %s" % (where, name, ", ".join(difflib.get_close_matches(name, ICONS, 4, 0.4)) or "see lucide.dev"))


# ---------- fonts ----------
def fonts(b, base, notes, bad):
    """{key: family, css name, weights, arabic, ...} and the @font-face rules, every font embedded."""
    out, css = {}, []
    for key, f in (b.get("fonts") or {"main": PLEX}).items():
        if key not in ("main", "display", "latin"):
            bad("fonts.%s: the keys are main, display and latin" % key)
            continue
        for k in ("family", "source", "license"):
            if not f.get(k):
                bad("fonts.%s.%s is missing" % (key, k))
        try:
            if f.get("files"):
                files = {int(w): (pathlib.Path(p).expanduser() if pathlib.Path(p).expanduser().is_absolute() else pathlib.Path(base) / p) for w, p in f["files"].items()}
            elif f.get("google"):
                files = brand_fonts.google_faces(f["family"])
            elif f.get("family") == PLEX["family"]:
                files = {int(w): pathlib.Path(p) for w, p in PLEX["files"].items()}
            else:
                bad('fonts.%s needs "files": {"400": "Regular.ttf", "700": "Bold.ttf"} or "google": true' % key)
                continue
            keep = sorted(files)
            if len(keep) > 5:  # regular and bold first, then the ones around them
                keep = sorted(sorted(keep, key=lambda w: [400, 700, 500, 600, 300, 800, 900, 200, 100].index(w) if w % 100 == 0 else 9)[:5])
            info = None
            for w in keep:
                info = brand_fonts.font_info(files[w])
                if info["variable"]:
                    notes.add("%s is a variable font: PowerPoint cannot embed it, so install it on the computer that opens the file, or give one TTF per weight." % f["family"])
                data = files[w].read_bytes()
                kind = {b"OTTO": "otf", b"wOFF": "woff"}.get(data[:4], "ttf")
                css.append("@font-face{font-family:'%s';font-weight:%d;src:url(\"data:font/%s;base64,%s\")}" % (f["family"], w, kind, base64.b64encode(data).decode()))
        except (brand_fonts.FontError, OSError, ValueError) as e:
            bad("fonts.%s: %s" % (key, e))
            continue
        arabic = not brand_fonts.missing(info["codepoints"], "".join(brand_fonts.ARABIC_LETTERS))
        if key in ("main", "display") and b.get("lang", "ar") == "ar" and not arabic:
            bad("fonts.%s: %s has no full Arabic alphabet. Use an Arabic family here and put this one in fonts.latin" % (key, f["family"]))
        out[key] = {**f, "css": f["family"], "weights": keep, "arabic": arabic}
    if "main" not in out and not any(True for k in (b.get("fonts") or {}) if k == "main"):
        bad("fonts.main is missing")
    return out, "".join(dict.fromkeys(css))


# ---------- build ----------
def make(b, base):
    """(html, notes) or exits with the list of problems."""
    notes, out = set(), problems(b, base)
    if not out:
        families, faces = fonts(b, base, notes, out.append)
    if not out:
        g = Guide(b, base, notes)
        g.fonts = families
        tail = "".join(",'%s'" % families[k]["css"] for k in ("latin",) if k in families) + ",sans-serif"
        g.stack = {"body": "'%s'%s" % (families["main"]["css"], tail), "display": "'%s'%s" % (families.get("display", families["main"])["css"], tail)}
        if any(s["type"] == "logo-construction" for s in b["slides"]):
            try:
                g.geo = mark_grid.analyse(mark_grid.read_mark(g.path(b["logos"]["mark"])))
                if not g.geo["grid"]:
                    out.append("logo-construction: %s. Remove this slide." % g.geo["gridless"])
            except mark_grid.MarkError as e:
                out.append("logo-construction: %s" % e)
    if out:
        sys.exit("brand.json needs %d fix%s:\n" % (len(out), "" if len(out) == 1 else "es") + "\n".join("  - " + x for x in out))
    g.total = len(b["slides"])
    pages = []
    for i, s in enumerate(b["slides"], 1):
        g.number = i
        if s["type"] == "divider":
            g.chapter = s["title"]
        elif TYPES[s["type"]]["chapter"] != "start" and (not g.chapter or (TYPES[s["type"]]["chapter"] == "finish" and s["type"] != "closing") or not any(x["type"] == "divider" for x in b["slides"])):
            g.chapter = next(c[g.lang] for c in CATALOG["chapters"] if c["id"] == TYPES[s["type"]]["chapter"])
        pages.append(g.page(s))
    if not any(c.get("cmyk") for c in g.palette) and any(s["type"] == "colors" for s in b["slides"]):
        notes.add("No CMYK or Pantone values were given, so the palette shows HEX and RGB only. Ask the printer or the designer; a computed CMYK is a guess.")
    if contrast(g.P, g.PAPER) < 3:
        notes.add("The primary colour is light (%.1f:1 on paper), so titles and small icons use the dark colour." % contrast(g.P, g.PAPER))
    hexes = [c["hex"].lstrip("#").upper() for c in g.palette if c["hex"].upper() not in (g.P, g.INK, g.PAPER)]
    theme = "dk1=%s, lt1=%s, dk2=%s, lt2=%s, accent1=%s" % tuple(x.lstrip("#") for x in (g.INK, g.PAPER, g.DEEP, g.SOFT, g.P)) + "".join(", accent%d=%s" % (i, h) for i, h in enumerate(hexes[:5], 2))
    d = "rtl" if g.rtl else "ltr"
    title = "%s: %s" % (g.name, g.L("guide"))
    engine = "resources/engine/nm-runtime/"
    return """<!DOCTYPE html>
<html lang="%s" dir="%s">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="nm-runtime" content="2">
<meta name="nm-stage" content="1920x1080">
<meta name="nm-pptx-theme" content="%s">%s
<title>%s</title>
<link rel="stylesheet" href="%snm-deck.css">
<style id="embedded-fonts">%s</style>
<style>%s</style>
</head>
<body dir="%s" data-nm-mode="classic">
<div class="deck-viewport">
<main class="deck-stage" id="deckStage">
%s
</main>
</div>
<script src="%snm-deck.js"></script>
</body>
</html>
""" % (g.lang, d, theme, '\n<meta name="nm-credits" content="off">' if b.get("credits") == "off" else "", htmllib.escape(title), engine, faces, g.css(), d, "\n".join(pages), engine), sorted(notes)


def cmd_check(args):
    path = pathlib.Path(args.brand).resolve()
    b = load(path)
    _, notes = make(b, path.parent)
    print("brand.json is complete: %d slides." % len(b["slides"]))
    for n in notes:
        print("note: " + n)
    return 0


def cmd_build(args):
    path = pathlib.Path(args.brand).resolve()
    b = load(path)
    html, notes = make(b, path.parent)
    out = pathlib.Path(args.out).resolve() if args.out else path.with_name("brand-guidelines.html")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        src = pathlib.Path(tmp) / "guide.html"
        src.write_text(html, encoding="utf-8")
        cmd = [sys.executable, str(ROOT / "scripts" / "build.py"), str(src), "--pack", str(out)]
        for flag in ("pdf", "pptx", "shots"):
            if getattr(args, flag):
                cmd += ["--" + flag, str(pathlib.Path(getattr(args, flag)).resolve())]
        code = subprocess.call(cmd)
    for n in notes:
        print("note: " + n)
    return code


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("types", help="list the slide types, or describe one")
    p.add_argument("type", nargs="?")
    p.set_defaults(run=cmd_types)
    p = sub.add_parser("init", help="write a brand.json to fill in")
    p.add_argument("dir")
    p.add_argument("--set", choices=list(SETS), default="standard")
    p.add_argument("--lang", choices=("ar", "en"), default="ar")
    p.set_defaults(run=cmd_init)
    p = sub.add_parser("check", help="list everything missing or wrong in a brand.json")
    p.add_argument("brand")
    p.set_defaults(run=cmd_check)
    p = sub.add_parser("build", help="build the guide")
    p.add_argument("brand")
    p.add_argument("--out", help="the HTML file (default: brand-guidelines.html beside brand.json)")
    p.add_argument("--pdf", help="also save the PDF here")
    p.add_argument("--pptx", help="also save the PowerPoint here")
    p.add_argument("--shots", help="also save one PNG per slide in this folder")
    p.set_defaults(run=cmd_build)
    p = sub.add_parser("docs", help="rewrite references/guideline-slides.md")
    p.set_defaults(run=cmd_docs)
    args = ap.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
