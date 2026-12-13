"""Brand guidelines: the catalog, its page and the drawing code agree; brand.json mistakes are named; logos are drawn safely."""
from __future__ import annotations

import copy
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

from _helpers import ROOT, SCRIPTS

sys.path.insert(0, str(SCRIPTS))
import guideline_slides as gs  # noqa: E402
import guidelines as gl  # noqa: E402

EXAMPLE = ROOT / "examples" / "brand-guidelines"


def example() -> dict:
    return json.loads((EXAMPLE / "brand.json").read_text(encoding="utf-8"))


class CatalogTest(unittest.TestCase):
    def test_the_readable_page_matches_the_catalog(self):
        self.assertEqual((ROOT / "references" / "guideline-slides.md").read_text(encoding="utf-8"), gl.docs(), "run: python3 scripts/guidelines.py docs")

    def test_every_type_is_described_and_drawn(self):
        for s in gs.CATALOG["slides"]:
            name = {"logo": "logo_", "files": "files_"}.get(s["id"], s["id"].replace("-", "_"))
            self.assertTrue(callable(getattr(gs.Guide, name, None)), s["id"])
            self.assertTrue(s["shows"] and s["why"] and s["title"]["ar"] and s["title"]["en"], s["id"])
            self.assertIn(s["level"], gs.CATALOG["levels"])
            self.assertTrue(all(f["put"] and (f["sample"] or not f["required"]) for f in s["fields"]), s["id"])

    def test_the_number_in_the_docs_is_the_number_of_types(self):
        for page in ("README.md", "SKILL.md"):
            found = set(re.findall(r"(\d+) (?:documented )?(?:slide )?types", (ROOT / page).read_text(encoding="utf-8")))
            self.assertLessEqual({n for n in found if int(n) > 20}, {str(len(gs.TYPES))}, page)


class BrandTest(unittest.TestCase):
    def test_the_example_builds_in_every_look_and_language(self):
        for look, lang in (("clean", "ar"), ("bold", "en"), ("grid", "ar")):
            b = {**example(), "look": look, "lang": lang}
            html, _ = gl.make(b, EXAMPLE)
            self.assertEqual(html.count("<section "), len(b["slides"]))
            self.assertNotIn("⟨", html)
            self.assertIn('dir="%s"' % ("rtl" if lang == "ar" else "ltr"), html)

    def test_a_new_brand_json_is_refused_until_it_is_filled(self):
        with tempfile.TemporaryDirectory() as tmp:
            for kind in gl.SETS:
                folder = Path(tmp) / kind
                sys.argv = ["guidelines.py", "init", str(folder), "--set", kind]
                self.assertEqual(gl.main(), 0)
                b = json.loads((folder / "brand.json").read_text(encoding="utf-8"))
                self.assertTrue(any("placeholder" in p for p in gl.problems(b, folder)))
                used = {s["type"] for s in b["slides"]} - {"divider"}
                self.assertEqual(used, {s["id"] for s in gs.CATALOG["slides"] if s["level"] in gl.SETS[kind]} - {"divider"})

    def test_mistakes_are_named_together(self):
        b = example()
        b["colors"]["palette"][0]["hex"] = "blue"
        b["slides"].append({"type": "logo-misus"})
        b["slides"].append({"type": "values"})
        b["slides"].append({"type": "icons", "names": ["hous"]})
        b["logos"]["mark"] = "logo/none.svg"
        text = "\n".join(gl.problems(b, EXAMPLE))
        for part in ("palette[0].hex", "logo-misuse", "items is missing", "house", "no file logo/none.svg"):
            self.assertIn(part, text)

    def test_color_shares_add_up(self):
        b = example()
        next(s for s in b["slides"] if s["type"] == "color-balance")["items"][0]["pct"] = 51
        self.assertTrue(any("not 100" in p for p in gl.problems(b, EXAMPLE)))


class LogoTest(unittest.TestCase):
    def guide(self, **logos):
        b = copy.deepcopy(example())
        b["logos"] = {**b["logos"], **logos}
        return gs.Guide(b, EXAMPLE, set())

    def test_class_colours_move_onto_the_shapes(self):
        out = gs.flat('<svg viewBox="0 0 1 1"><style>.a,.b{fill:#111}.b{stroke:#222}</style><path class="a" d="M0 0"/><path class="b" d="M1 1"/></svg>')
        self.assertNotIn("<style", out)
        self.assertNotIn("class=", out)
        self.assertEqual(out.count('fill="#111"'), 2)
        self.assertIn('stroke="#222"', out)
        self.assertTrue(gs.simple(out))

    def test_a_logo_that_would_vanish_is_drawn_readable(self):
        g = self.guide(primary={"light": "logo/mark.svg"})
        name, color = g.pick("primary", g.P)
        self.assertEqual((name, color), ("logo/mark.svg", "#FFFFFF"))
        self.assertTrue(g.notes)

    def test_the_right_file_for_each_background(self):
        g = self.guide()
        self.assertEqual(g.pick("primary", "#FFFFFF"), ("logo/primary-light.svg", None))
        self.assertEqual(g.pick("primary", g.P), ("logo/primary-dark.svg", None))

    def test_the_scale_keeps_the_primary_and_gets_darker(self):
        for c in ("#1F3FD6", "#F5B700", "#101010", "#E2562B", "#CFDDFF"):
            steps = list(gs.ramp(c).values())
            self.assertIn(c, steps)
            lums = [gs.lum(s) for s in steps]
            self.assertEqual(lums, sorted(lums, reverse=True), c)


if __name__ == "__main__":
    unittest.main()
