# Changelog

## 1.0.0 (2026-11-27)

- Initial public release of the `verify-ui` Agent Skill (`SKILL.md`, `references/steps-format.md`, `scripts/verify-ui.mjs`, `scripts/dom-checks.mjs`).
- Multi-width Chromium verification runner (`--widths`) with automatic fresh-context checks for `pageerror`, `console.error`, unexpected HTTP 4xx/5xx, horizontal document overflow, clipped text without `text-overflow: ellipsis` or `line-clamp`, clipped `<input>` / `<select>` / `<textarea>` values, and leaked runtime values (`undefined`, `NaN`, `[object ...]`, `Invalid Date`, JS stack traces).
- Declarative `--steps` JSON runner supporting `click`, `fill`, `select`, `press`, `wait`, `waitFor`, `expectVisible`, `expectHidden`, `expectText`, `expectFocus`, `shot`, and `check`.
- Repeatable `--fault` network injection (`500` or any HTTP status, `abort`, `malformed`, `empty`, `hang`, `slow:<ms>`) with filtering for expected injected-URL resource error logs.
- Side-by-side `--ref` visual comparison sheet builder (`compare-<width>.png`) accepting mockup images or live/local URLs.
- Optional `--a11y` WCAG 2.0/2.1/2.2 A/AA/AAA axe-core pass per captured state.
