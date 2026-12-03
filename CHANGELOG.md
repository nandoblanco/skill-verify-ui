# Changelog

## 1.1.0 (2026-12-03)

- Rename the Agent Skill to `ui-fix-loop`, the GitHub repository to `skill-ui-fix-loop`, and the npm package to `@nandoblanco/ui-fix-loop` to make the test, inspect, fix, and retest workflow explicit.
- Make `scripts/ui-fix-loop.mjs` the primary runner and use `.screenshots/ui-fix-loop/` by default; retain `scripts/verify-ui.mjs` as a compatibility entrypoint and preserve `verify-summary.json`.
- Clarify that the agent performs the repair loop while the standalone runner performs one verification pass; retain the existing stop-loss limit and checks.
- Define completion using scoped acceptance criteria and final-run evidence, make the design reference optional, and distinguish blocked/unverified outcomes from completion. Clarify that `--ref` produces comparison images rather than an automatic match score.

## 1.0.1 (2026-12-02)

- Correct the Node.js requirement to 22.20+ across package metadata, the lockfile, skill compatibility, and installation documentation to cover the locked dependencies and Skills CLI.
- Prepare the first public npm release as `@nandoblanco/verify-ui` with public access and standalone runner installation instructions. The Agent Skill name and GitHub installation command remain unchanged.

## 1.0.0 (2026-11-27)

- Initial public release of the `verify-ui` Agent Skill (`SKILL.md`, `references/steps-format.md`, `scripts/verify-ui.mjs`, `scripts/dom-checks.mjs`).
- Multi-width Chromium verification runner (`--widths`) with automatic fresh-context checks for `pageerror`, `console.error`, unexpected HTTP 4xx/5xx, horizontal document overflow, clipped text without `text-overflow: ellipsis` or `line-clamp`, clipped `<input>` / `<select>` / `<textarea>` values, and leaked runtime values (`undefined`, `NaN`, `[object ...]`, `Invalid Date`, JS stack traces).
- Declarative `--steps` JSON runner supporting `click`, `fill`, `select`, `press`, `wait`, `waitFor`, `expectVisible`, `expectHidden`, `expectText`, `expectFocus`, `shot`, and `check`.
- Repeatable `--fault` network injection (`500` or any HTTP status, `abort`, `malformed`, `empty`, `hang`, `slow:<ms>`) with filtering for expected injected-URL resource error logs.
- Side-by-side `--ref` visual comparison sheet builder (`compare-<width>.png`) accepting mockup images or live/local URLs.
- Optional `--a11y` WCAG 2.0/2.1/2.2 A/AA/AAA axe-core pass per captured state.
