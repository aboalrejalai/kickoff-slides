# CLAUDE.md

`AGENTS.md` is a symlink to this file: edit only this one.

## Project

Kickoff Slides: an open-source agent skill that turns a topic, an article or an existing deck into a cinematic 1920x1080 HTML presentation (Arabic right to left and English), a logo and colours into complete brand guidelines, and exams into print-ready A4 pages, each with PDF and editable PowerPoint downloads. Owner: Mohammed Abo Alrejal. Read `SKILL.md` for the workflow and `references/` for the runtime contract.

## Layout

- `SKILL.md`: the workflow agents follow. `scripts/deck_helper.py`: every command (plan-lint, scaffold, audit-deck, check, install, edit).
- `resources/engine/nm-runtime/`: the motion runtime (data-* attributes, no hand-written JS in decks).
- `scripts/build.py`: embeds fonts, engine and PDF into one file; `--pack` for decks with a linked engine, `--pptx` to save the PowerPoint for checking.
- `scripts/guidelines.py`: brand guidelines from `brand.json`; `assets/guidelines/catalog.json` is the source of every slide type (then run `guidelines.py docs`), `scripts/guideline_slides.py` draws them.
- `assets/`: exam and one-file deck templates. `references/exams.md`: the exam workflow.
- `editor/`: Kickoff Slides Studio source; its build is `resources/nm-studio/nm-studio.mjs` and must stay in sync (`cd editor && npm run build`, then copy `dist/nm-studio.mjs`).
- `examples/showcase/`: reference deck that must pass all gates. `examples/brand-guidelines/`: a fictional brand; never put a real client here.

## Checks

- `python3 -m unittest discover -s tests/python`
- `cd editor && npx tsc --noEmit -p . && npx vitest run`
- `cd tests/runtime && npm install && npm test` (Playwright)

## Rules

- Versions: every set of changes raises the last number in `README.md`, `SKILL.md` (`metadata.version` and the title), `editor/package.json`, `VERSION` in `editor/src/cli/nm-studio.ts` (then rebuild the bundle), the version test in `editor/test/cli/cli.test.ts` and `CHANGELOG.md`, in the same commit.
- Git: commit and push to `main` after every change.
- Documentation (README, CHANGELOG, notes) is written in English. Do not mention other projects or developers anywhere in the repository, except the copyright and license notices bundled licenses require (`THIRD_PARTY_NOTICES.md` and the `LICENSE` files inside component folders).
- Keep the `nm-` prefix and the runtime contract stable; new slide types go in as new layouts or presets, not breaking changes.
- Only ship fonts and assets whose license allows redistribution; record each in `THIRD_PARTY_NOTICES.md`.
