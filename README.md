# ui-fix-loop

**Portable Agent Skill and Node Playwright verification runner**: fast edit-and-retest loops across desktop and mobile widths, automatic DOM clipping and runtime-error detection, declarative interactive step assertions, API fault injection, and side-by-side design mockup comparison.

![ui-fix-loop preview](./assets/screenshot.png)

## Background

When iterating on HTML, CSS, or frontend JavaScript with an AI coding agent, verifying the result in a real browser usually starts as ad-hoc screenshot scripts or prompt instructions. In daily use, that approach hits three recurring problems:

1. **Silent UI regressions slip past plain screenshots:** horizontal overflow, text clipped by `overflow: hidden`, truncated `<input>` / `<select>` values, and leaked `undefined` / `NaN` / `[object Object]` strings are easy to miss visually unless checked directly in the DOM.
2. **One-off Playwright scripts waste time and drift:** rewriting inline browser scripts for every modal, tab, form validation flow, or API failure state burns tokens and often reuses dirty page state instead of proving fixes in a fresh context.
3. **Design-match tweaks lack a consistent side-by-side view:** comparing a local page against a mockup PNG or reference URL requires manual alignment, and without a clear stop-loss rule agents can loop indefinitely on minor deltas.

`ui-fix-loop` packages that workflow into a single self-contained Agent Skill (`SKILL.md` + Node ESM runner):

1. **Zero-boilerplate DOM & runtime checks (`scripts/dom-checks.mjs`):** every run opens a fresh Chromium context per viewport width and automatically checks `pageerror`, `console.error`, unexpected HTTP 4xx/5xx, horizontal overflow, clipped text, clipped input/select/textarea values, and leaked runtime strings.
2. **Declarative flows, fault injection, and visual diffs (`scripts/ui-fix-loop.mjs`):** pass `--steps` JSON to drive clicks, inputs, keyboard keys, and assertions; `--fault` to simulate HTTP 500, aborts, malformed JSON, empty bodies, hangs, or latency; `--ref` to stitch a Reference vs. Actual comparison sheet; and `--a11y` for WCAG 2.0/2.1/2.2 A/AA/AAA axe-core checks.
3. **Cross-agent portability (`SKILL.md`):** follows the open Agent Skills specification so it works in Claude Code, OpenCode, Cursor, Codex, and standalone terminals with no host-specific plugins or wrappers.

## Features

| Feature | Details |
| :--- | :--- |
| Multi-width fresh-context runs | Tests every width in `--widths` (default `375,1440`) inside a clean Chromium context so cached state never masks regressions. |
| Automatic DOM bug checks | Flags `horizontal-overflow`, `text-clipped` (skips intentional `text-overflow: ellipsis` and `-webkit-line-clamp`), `value-clipped` (measures `<input>`, `<select>`, `<textarea>` via `scrollWidth` and Canvas `measureText`), and `leaked-value` (`undefined`, `NaN`, `[object ...]`, `Invalid Date`, JS stack frames; skips `<pre>` / `<code>`). |
| Runtime & HTTP monitoring | Captures `pageerror`, `console.error`, and unexpected HTTP 4xx/5xx responses while ignoring expected failures caused by injected `--fault` URLs. |
| Declarative interactive steps | Drives `click`, `fill`, `select`, `press`, `wait`, `waitFor`, `expectVisible`, `expectHidden`, `expectText`, `expectFocus`, `shot`, and `check` from a reusable JSON array (`--steps`). |
| Network fault injection | Repeatable `--fault pattern=mode` intercepts matching requests with any HTTP status (`500`, `403`, `404`), `abort`, `malformed`, `empty`, `hang`, or `slow:<ms>`. |
| Side-by-side design comparison | `--ref <image-or-url>` builds a labeled `compare-<width>.png` sheet placing Reference on the left and Actual on the right. |
| Optional WCAG AAA axe pass | `--a11y` runs `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `wcag2aaa`, `wcag21aaa`) on initial load and every captured step, tagging AAA-only violations with `[AAA]`. |
| Deterministic exit code & summary | Exits `0` on pass and `1` on any failure, writing `verify-summary.json` plus all PNG captures into `.screenshots/ui-fix-loop/` (or `--out`). |

## Installation

Requires Node.js 22.20+.

### Option 1: Install via Agent Skills CLI (Recommended)

```sh
npx skills add nandoblanco/skill-ui-fix-loop
```

Then install Node dependencies and Chromium once inside the installed skill directory (for example, `~/.agents/skills/ui-fix-loop` or `~/.claude/skills/ui-fix-loop`):

```sh
npm install
npm run setup
```

### Option 2: Clone Directly into Your Skills Folder

Clone into whichever skills directory your agent reads (`~/.agents/skills/ui-fix-loop`, `~/.claude/skills/ui-fix-loop`, or `.agents/skills/ui-fix-loop` inside a project):

```sh
git clone https://github.com/nandoblanco/skill-ui-fix-loop.git ~/.agents/skills/ui-fix-loop
cd ~/.agents/skills/ui-fix-loop
npm install
npm run setup
```

### Option 3: Install the Standalone Runner from npm

Install the runner in your project without registering the Agent Skill:

```sh
npm install @nandoblanco/ui-fix-loop
npx playwright install chromium
node node_modules/@nandoblanco/ui-fix-loop/scripts/ui-fix-loop.mjs http://localhost:3000 --widths 375,1440
```

Use Option 1 or 2 when your coding agent should also discover `SKILL.md`.

### From a Local Directory

Run the CLI directly against any local dev server or `file://` page without registering the skill:

```sh
node /path/to/ui-fix-loop/scripts/ui-fix-loop.mjs http://localhost:3000 --widths 375,1440
```

## Usage

### Migration from verify-ui

The skill and npm package are now named `ui-fix-loop`; the GitHub repository is `skill-ui-fix-loop`. Update installed skill folders and commands to the new names. `scripts/verify-ui.mjs` remains a compatibility entrypoint inside the new package. The default output folder is now `.screenshots/ui-fix-loop/`; `--out` still overrides it and `verify-summary.json` is unchanged.

The coding agent performs the test, inspect, edit, and retest loop. The standalone runner performs one verification pass and does not edit source or retry automatically.

### How the loop knows it is done

Define the requested outcome, pages, states, viewport widths, and observable acceptance criteria before editing. A design reference is optional. With `--ref`, the runner creates a side-by-side image for the agent to inspect; it does not calculate a similarity score or decide whether the design matches. Without a reference, verify the requested behavior, stated layout requirements, and existing project conventions.

The scoped change is done only when the final run demonstrates every acceptance criterion, automated checks pass (or each false positive is explicitly justified), and the agent inspects every final screenshot. For example: a dialog opens by keyboard, closes on Escape, restores focus to its trigger, and fits at 375px and 1440px. Exit `0` alone is not proof of visual correctness or good UX. A justified false positive still produces a nonzero runner exit and must be disclosed as an exception.

Report untested states as **unverified** and unresolved failures or the three-pass stop-loss as **blocked**, not done. This is scoped implementation verification, not usability research or proof that users can accomplish their goals.

### Agent Workflow (`SKILL.md`)

Once installed, ask your agent to verify a UI change using natural phrases such as:

- `"Verify this layout change at mobile and desktop until it passes."`
- `"Test the signup modal flow and API 500 error state till fixed."`
- `"Match this card component against ./design/card-mockup.png."`

The skill instructs the agent to:

1. Reproduce reported bugs before editing code.
2. Run `scripts/ui-fix-loop.mjs` from the project root so screenshots save under `.screenshots/ui-fix-loop/`.
3. Inspect every captured PNG directly (automated checks do not replace visual review).
4. Re-run in a fresh context until exit code is `0`, stopping after 3 passes if the same failure persists to avoid blind loops.

### Direct CLI Examples

Run from your project root:

```sh
# Basic mobile + desktop verification
node scripts/ui-fix-loop.mjs http://localhost:3000 --widths 375,1440

# Interactive steps + WCAG AAA axe checks
node scripts/ui-fix-loop.mjs http://localhost:3000/settings --steps ./steps.json --a11y

# Side-by-side comparison against a mockup PNG or reference URL
node scripts/ui-fix-loop.mjs http://localhost:3000/pricing --widths 1440 --ref ./mockups/pricing.png

# Test error and latency resilience
node scripts/ui-fix-loop.mjs http://localhost:3000/checkout --steps ./checkout-steps.json --fault "/api/pay=500" --fault "/api/tax=slow:1200"
```

## Step File & Fault Reference

### `--steps` Actions and Assertions (`references/steps-format.md`)

| Key | Behavior |
| :--- | :--- |
| `click` | Clicks the first matching locator (`5s` timeout). |
| `fill` + `value` | Fills an `<input>` or `<textarea>` with `value`. |
| `select` + `value` | Selects an `<option>` by value or visible label. |
| `press` | Presses a keyboard key (`Tab`, `Enter`, `Escape`, `ArrowDown`, etc.). |
| `wait` | Waits for `N` milliseconds. |
| `waitFor` | Waits until the locator becomes visible (`5s` timeout). |
| `expectVisible` | Records a failure if the locator is not visible. |
| `expectHidden` | Records a failure if the locator is not hidden. |
| `expectText` + `contains` | Records a failure if normalized `innerText` does not include `contains`. |
| `expectFocus` | Records a failure if `document.activeElement` does not match the CSS selector. |
| `shot` | Saves `<name>-<shot>-<width>.png` and runs all DOM checks (+ `--a11y` if enabled). |
| `check` | Runs all DOM checks (+ `--a11y` if enabled) without writing a PNG. |

### `--fault` Modes

| Syntax | Behavior |
| :--- | :--- |
| `pattern=500` (any 3-digit status) | Returns that HTTP status with JSON `{ "error": "Injected fault <status>" }`. |
| `pattern=abort` | Aborts the matching network request (`failed`). |
| `pattern=malformed` | Returns HTTP `200` with invalid JSON (`{invalid json`). |
| `pattern=empty` | Returns HTTP `200` with an empty response body. |
| `pattern=hang` | Keeps the request open until the browser context closes. |
| `pattern=slow:1500` | Delays the real request by `1500ms`, then continues normally. |

## How It Works (Architecture & Internals)

### 1. Argument Parsing & Output Setup (`scripts/ui-fix-loop.mjs`)

`flag()` and `flags()` parse single and repeatable CLI flags (`--widths`, `--steps`, `--ref`, `--fault`, `--a11y`, `--out`, `--name`, `--no-full`, `--help`). Any `http://`, `https://`, or `file://` URL is accepted. Screenshots and `verify-summary.json` default to `.screenshots/ui-fix-loop/` relative to the caller's working directory so skill files stay clean.

### 2. Per-Width Context Isolation & Fault Routing (`parseFault` & `context.route`)

For each width in `widths`, the runner launches a fresh Chromium `BrowserContext` (`812px` tall at `<=480px`, `900px` tall otherwise) and injects `selectorInitScript` (`window.__saPath`) before page scripts run. Every `--fault` entry registers a `context.route()` handler and records intercepted URLs in `faultHits` so Chromium's expected `"Failed to load resource"` console line and injected 4xx/5xx responses do not produce false failures.

### 3. Browser-Side DOM Checks (`runDomChecks` in `scripts/dom-checks.mjs`)

`inspectState()` invokes `runDomChecks(page)` on initial load and after every `shot` or `check` step:

1. **Horizontal overflow:** compares `documentElement.scrollWidth` against `clientWidth` and collects up to 5 top-level offending elements outside scroll containers.
2. **Clipped text:** inspects visible elements with `overflow: hidden|clip`, skipping intentional `text-overflow: ellipsis` (`white-space: nowrap`) and `-webkit-line-clamp`.
3. **Clipped form values:** checks `<input>`, `<select>`, and `<textarea>` elements using `scrollWidth` plus a 2D Canvas `measureText()` measurement against available inner width (reserving `22px` for `<select>` dropdown arrows).
4. **Leaked runtime values:** walks visible text nodes outside `<pre>`, `<code>`, `<script>`, `<style>`, `<noscript>`, and `<template>` against a pattern matching `undefined`, `NaN`, `[object Object|Array|Event|Promise|...]`, `Invalid Date`, JS error prefixes, and stack frames.

### 4. Optional Accessibility Pass & Side-by-Side Comparison (`inspectState` & `buildCompare`)

When `--a11y` is set, `inspectState()` runs `new AxeBuilder({ page }).withTags(axeTags).analyze()` across WCAG 2.0/2.1/2.2 A, AA, and AAA rules and prefixes AAA-only findings with `[AAA]`. When `--ref` is set, `buildCompare()` either renders a reference URL at the same viewport or encodes a local mockup image, then composites Reference and Actual side by side into `compare-<width>.png`.

### 5. Machine-Readable Output & Exit Code

Every failure appends `{ width, state, rule, detail }` via `recordFail()`. At completion, `verify-summary.json` is written alongside all PNG paths, printed as `FAIL` / `SHOT` / `SUMMARY` lines to stdout, and the process exits `0` (clean) or `1` (any failure).

## Directory Structure

```text
ui-fix-loop/
├── SKILL.md                  # Agent Skill instructions and trigger metadata
├── README.md                 # Documentation and CLI reference
├── CHANGELOG.md              # Release history
├── LICENSE                   # MIT license
├── package.json              # Node dependencies (playwright, @axe-core/playwright)
├── .gitignore                # Excludes node_modules, .screenshots, .backups
├── assets/
│   └── screenshot.png        # Side-by-side comparison preview
├── references/
│   └── steps-format.md       # Step actions, assertions, and fault modes
└── scripts/
    ├── dom-checks.mjs        # Shared browser-side overflow/clipping/leak checks
    ├── ui-fix-loop.mjs       # Main Playwright verification CLI
    └── verify-ui.mjs         # Legacy runner entrypoint
```

## CLI Commands

```sh
# Print usage
node scripts/ui-fix-loop.mjs --help

# Install Chromium once after npm install
npm run setup

# Run verification via npm script
npm run verify -- http://localhost:3000 --widths 375,1440 --a11y
```

## License

MIT
