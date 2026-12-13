# Example: brand guidelines

**Labina (لبنة) is a fictional tile workshop.** Its name, people, logo and addresses were made up for this example.

| File | What it is |
|---|---|
| `brand-guidelines.pdf` | The finished guide. Open this first |
| `brand.json` | Everything the guide is made from: 48 of the 50 slide types, with real texts. `illustration` and `mockup` are missing because they need real pictures |
| `logo/` | The logo files: primary, horizontal and vertical for light and dark backgrounds, and the mark |
| `preview.jpg` | A few of its slides |

Build it as HTML, PDF and PowerPoint:

```bash
python3 scripts/guidelines.py build examples/brand-guidelines/brand.json --out /tmp/labina.html --pdf /tmp/labina.pdf --pptx /tmp/labina.pptx
```

Use it to see how long texts should be. Start your own guide with `guidelines.py init`, not with a copy of this file.
