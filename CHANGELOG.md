# Changelog

All notable changes to Kickoff Slides, newest first. Every set of changes raises the last number (`0.0.2`, `0.0.3`, …) in `README.md`, `SKILL.md`, `editor/package.json`, `editor/src/cli/nm-studio.ts` (`VERSION`), `editor/test/cli/cli.test.ts` and this file in the same commit.

## Release index

| Version | Date | Highlights |
| :--- | :--- | :--- |
| [0.0.1](#001) | 2026-12-06 | First release: full fork of nevermind-slides renamed to Kickoff Slides. |

## 0.0.1

- Forked from [TurkiHassan/nevermind-slides](https://github.com/TurkiHassan/nevermind-slides) (MIT, commit `7117d8f`) with all of its parts: the motion runtime, the `anatomy` engine, layout presets, fonts, the deck helper, the editor, tests, examples and evals.
- Renamed to Kickoff Slides: skill name `kickoff-slides`, editor name Kickoff Slides Studio, installer paths and slash command `/kickoff-slides`, repository links to `aboalrejalai/kickoff-slides`.
- Kept on purpose: the `nm-` prefix of runtime files, CSS classes and `NM_*` variables, so decks built with the upstream stay compatible.
- `LICENSE` keeps the original copyright line next to the new one; the upstream roadmap moved to `docs/UPSTREAM_ROADMAP.md`.
- Version starts at `0.0.1`.
