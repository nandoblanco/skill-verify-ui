# Step File & Fault Injection Format (`ui-fix-loop.mjs`)

Pass `--steps <file.json>` to drive interactive flows and assert UI state at every width in `--widths`.

## Step Actions & Assertions

Each entry in the JSON array runs in order. One object can combine an action and a check or screenshot.

```json
[
  { "click": "#open-modal" },
  { "waitFor": "dialog[open]", "expectVisible": "dialog[open]", "shot": "modal-open" },
  { "fill": "#email", "value": "bad-email" },
  { "click": "dialog button[type=submit]" },
  { "expectText": "#email-error", "contains": "valid email", "shot": "validation-error" },
  { "press": "Escape" },
  { "expectHidden": "dialog[open]", "expectFocus": "#open-modal", "check": "modal-closed" }
]
```

Supported keys per step:

| Key | Behavior |
| --- | --- |
| `click` | Clicks the first matching locator (`5s` timeout) |
| `fill` + `value` | Fills an input or textarea with `value` |
| `select` + `value` | Selects an `<option>` by value or label |
| `press` | Presses a keyboard key (`Tab`, `Enter`, `Escape`, `ArrowDown`, etc.) |
| `wait` | Sleeps for `N` milliseconds |
| `waitFor` | Waits until the locator is visible (`5s` timeout) |
| `expectVisible` | Fails if the locator is not visible |
| `expectHidden` | Fails if the locator is not hidden |
| `expectText` + `contains` | Fails if the element's normalized `innerText` does not include `contains` |
| `expectFocus` | Fails if `document.activeElement` does not match the CSS selector |
| `shot` | Saves `<name>-<shot>-<width>.png` and runs all DOM bug checks (+ `--a11y` if set) |
| `check` | Runs all DOM bug checks (+ `--a11y` if set) without saving a PNG |

## Fault Injection (`--fault`)

Pass `--fault <pattern=mode>` one or more times to verify error and loading resilience:

- `/api/save=500` (or any 3-digit HTTP status like `403`, `404`, `503`) -> returns JSON `{ "error": "Injected fault <status>" }`
- `/api/save=abort` -> aborts the network request (`failed`)
- `/api/data=malformed` -> returns HTTP 200 with invalid JSON `{invalid json`
- `/api/data=empty` -> returns HTTP 200 with empty body
- `/api/load=hang` -> holds the request open until the context closes (tests loading/spinner state)
- `/api/save=slow:1500` -> delays the real request by `1500ms`, then lets it through

Injected HTTP error statuses (and Chromium's matching "Failed to load resource" console line for the injected URL) are ignored by the unexpected-HTTP-error check so only real app failures (uncaught `pageerror`, app `console.error`, leaked `undefined`/`NaN`, missing error feedback) fail the run.
