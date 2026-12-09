# Changelog

All notable changes to Kickoff Slides, newest first. Every set of changes raises the last number in `README.md`, `SKILL.md`, `editor/package.json`, `VERSION` in `editor/src/cli/nm-studio.ts` (then rebuild the bundle), the version test in `editor/test/cli/cli.test.ts` and this file, in the same commit.

## Release index

| Version | Date | Highlights |
| :--- | :--- | :--- |
| [0.0.3](#003) | 2026-12-09 | English documentation, cleaned notices. |
| [0.0.2](#002) | 2026-12-09 | Save PDF button and P key in every deck. |
| [0.0.1](#001) | 2026-12-06 | First release. |

## 0.0.3

- README, CHANGELOG and project notes rewritten in English.
- `THIRD_PARTY_NOTICES.md` lists only the bundled fonts and components with their licenses.
- The figure gallery publishing script was removed from `anatomy`.
- Temporary style previews now live in `.kickoff-previews/`.

## 0.0.2

- Runtime: a Save PDF button in the control bar and the **P** key. It opens print mode (all slides, all steps revealed, one 1920x1080 page per slide), waits for fonts, opens the print dialog, and returns to the slide afterwards. Listed in the `?` help.
- Print keeps backgrounds and colours (`print-color-adjust: exact`).

## 0.0.1

- First release of Kickoff Slides: motion runtime, `anatomy` figure engine, layout presets, fonts, deck helper, Kickoff Slides Studio editor, tests, showcase and evals.
