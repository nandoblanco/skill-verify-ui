"use strict";
// Targeted UI verification runner for fix-till-verified and design-match loops.
// Usage: node scripts/ui-fix-loop.mjs <url> [--widths 375,1440] [--steps steps.json] [--ref img-or-url]
//        [--fault pattern=500|abort|malformed|empty|hang|slow:ms] [--a11y] [--out dir] [--name slug] [--no-full]
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "fs";
import path from "path";
import { selectorInitScript, runDomChecks } from "./dom-checks.mjs";

const args = process.argv.slice(2);
const usage = "Usage: node ui-fix-loop.mjs <url> [--widths 375,1440] [--steps file.json] [--ref img|url] [--fault pat=mode] [--a11y] [--out dir] [--name slug] [--no-full]";
if (args.includes("--help") || args.includes("-h")) {
  console.log(usage);
  process.exit(0);
}
const targetUrl = args.find(function (a) { return /^(https?|file):\/\//.test(a); });
if (!targetUrl) {
  console.error(usage);
  process.exit(1);
}
function flag(name, def) { const i = args.indexOf(name); return i > -1 ? args[i + 1] : def; }
function flags(name) {
  const out = [];
  for (let i = 0; i < args.length; i++) if (args[i] === name && args[i + 1]) out.push(args[i + 1]);
  return out;
}

const widths = flag("--widths", "375,1440").split(",").map(function (w) { return parseInt(w.trim(), 10); }).filter(function (w) { return w >= 200; });
const stepsFile = flag("--steps", null);
const refArg = flag("--ref", null);
const faults = flags("--fault").map(parseFault);
const runA11y = args.includes("--a11y");
const fullPage = !args.includes("--no-full");
const name = flag("--name", "verify").replace(/[^\w-]/g, "");
const outDir = path.resolve(flag("--out", path.join(".screenshots", "ui-fix-loop")));
fs.mkdirSync(outDir, { recursive: true });
const steps = stepsFile ? JSON.parse(fs.readFileSync(path.resolve(stepsFile), "utf8")) : [];
const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "wcag2aaa", "wcag21aaa"];

const summary = { url: targetUrl, date: new Date().toISOString(), widths, failures: [], shots: [], states: [] };
const browser = await chromium.launch();

for (const width of widths) {
  const height = width <= 480 ? 812 : 900;
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(selectorInitScript);

  const faultHits = new Set();
  for (const f of faults) {
    await context.route(f.glob, async function (route) {
      faultHits.add(route.request().url());
      if (f.mode === "abort") return route.abort("failed");
      if (f.mode === "hang") return new Promise(function () {});
      if (f.mode === "malformed") return route.fulfill({ status: 200, contentType: "application/json", body: "{invalid json" });
      if (f.mode === "empty") return route.fulfill({ status: 200, contentType: "application/json", body: "" });
      if (f.slowMs) {
        await new Promise(function (r) { setTimeout(r, f.slowMs); });
        return route.continue();
      }
      return route.fulfill({ status: f.status, contentType: "application/json", body: JSON.stringify({ error: "Injected fault " + f.status }) });
    });
  }

  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", function (e) { runtimeErrors.push({ kind: "pageerror", msg: e.message }); });
  page.on("console", function (m) {
    if (m.type() !== "error") return;
    const locUrl = m.location() && m.location().url;
    if (locUrl && faultHits.has(locUrl) && m.text().startsWith("Failed to load resource")) return;
    runtimeErrors.push({ kind: "console-error", msg: m.text() });
  });
  page.on("response", function (r) {
    if (r.status() >= 400 && !faultHits.has(r.url())) runtimeErrors.push({ kind: "http-error", msg: r.status() + " " + r.url() });
  });

  try {
    const res = await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 30000 });
    if (!targetUrl.startsWith("file://") && (!res || !res.ok())) {
      recordFail(width, "load", "http-status", "Page returned HTTP " + (res ? res.status() : "no response"));
      await context.close();
      continue;
    }
  } catch (e) {
    recordFail(width, "load", "navigation-error", e.message.split("\n")[0]);
    await context.close();
    continue;
  }

  const baseShot = path.join(outDir, name + "-" + width + ".png");
  await page.screenshot({ path: baseShot, fullPage });
  summary.shots.push(baseShot);
  await inspectState(page, width, "initial");

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const label = s.shot || s.check || ("step-" + (i + 1));
    try {
      if (s.click) await page.locator(s.click).first().click({ timeout: 5000 });
      if (s.fill !== undefined) await page.locator(s.fill).first().fill(String(s.value ?? ""), { timeout: 5000 });
      if (s.select !== undefined) await page.locator(s.select).first().selectOption(String(s.value ?? ""), { timeout: 5000 });
      if (s.press) await page.keyboard.press(s.press);
      if (s.waitFor) await page.locator(s.waitFor).first().waitFor({ state: "visible", timeout: 5000 });
      if (s.wait) await page.waitForTimeout(Number(s.wait));
      if (s.expectVisible) {
        const ok = await page.locator(s.expectVisible).first().isVisible();
        if (!ok) recordFail(width, label, "expect-visible", "Expected visible: " + s.expectVisible);
      }
      if (s.expectHidden) {
        const ok = await page.locator(s.expectHidden).first().isHidden();
        if (!ok) recordFail(width, label, "expect-hidden", "Expected hidden: " + s.expectHidden);
      }
      if (s.expectText) {
        const txt = (await page.locator(s.expectText).first().innerText({ timeout: 5000 })).replace(/\s+/g, " ");
        if (!txt.includes(s.contains || "")) recordFail(width, label, "expect-text", s.expectText + " did not contain \"" + s.contains + "\" (got \"" + txt.slice(0, 80) + "\")");
      }
      if (s.expectFocus) {
        const matched = await page.evaluate(function (sel) { return Boolean(document.activeElement && document.activeElement.matches(sel)); }, s.expectFocus);
        if (!matched) recordFail(width, label, "expect-focus", "Active element does not match " + s.expectFocus);
      }
      if (s.shot) {
        const shotFile = path.join(outDir, name + "-" + s.shot.replace(/[^\w-]/g, "") + "-" + width + ".png");
        await page.screenshot({ path: shotFile, fullPage });
        summary.shots.push(shotFile);
        await inspectState(page, width, s.shot);
      } else if (s.check) {
        await inspectState(page, width, s.check);
      }
    } catch (e) {
      recordFail(width, label, "step-error", e.message.split("\n")[0]);
    }
  }

  for (const err of runtimeErrors) recordFail(width, "runtime", err.kind, err.msg);
  await context.close();

  if (refArg) await buildCompare(browser, width, height, baseShot, refArg);
}

await browser.close();
const summaryPath = path.join(outDir, "verify-summary.json");
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

console.log("Verified " + targetUrl + " at widths " + widths.join(",") + " | failures: " + summary.failures.length);
for (const f of summary.failures) console.log("FAIL [" + f.width + "px " + f.state + " " + f.rule + "] " + f.detail);
for (const s of summary.shots) console.log("SHOT " + s);
console.log("SUMMARY " + summaryPath);
process.exit(summary.failures.length ? 1 : 0);

function parseFault(raw) {
  const eq = raw.lastIndexOf("=");
  if (eq < 1) throw new Error("Invalid --fault (use pattern=500|abort|malformed|empty|hang|slow:ms): " + raw);
  const pat = raw.slice(0, eq);
  const val = raw.slice(eq + 1);
  const glob = pat.includes("*") ? pat : "**/*" + pat + "*";
  if (/^\d{3}$/.test(val)) return { glob, status: Number(val) };
  if (val.startsWith("slow:")) return { glob, slowMs: Number(val.slice(5)) || 1500 };
  return { glob, mode: val };
}

function recordFail(width, state, rule, detail) {
  summary.failures.push({ width, state, rule, detail });
}

async function inspectState(page, width, state) {
  const dom = await runDomChecks(page);
  const stateRec = { width, state, overflow: Boolean(dom.overflow), textClipped: dom.textClipped.length, valueClipped: dom.valueClipped.length, leakedValues: dom.leakedValues.length, axeViolations: 0 };
  if (dom.overflow) {
    for (const o of dom.overflow.offenders) recordFail(width, state, "horizontal-overflow", o.selector + " extends to " + o.right + "px (viewport " + dom.overflow.vw + "px)");
  }
  for (const t of dom.textClipped) recordFail(width, state, "text-clipped", t.selector + " (" + t.axis + " " + t.scrollW + "x" + t.scrollH + " in " + t.clientW + "x" + t.clientH + "): \"" + t.text + "\"");
  for (const v of dom.valueClipped) recordFail(width, state, "value-clipped", v.selector + " (" + v.kind + " " + v.scrollW + "px in " + v.clientW + "px): \"" + v.value + "\"");
  for (const l of dom.leakedValues) recordFail(width, state, "leaked-value", l.selector + " contains \"" + l.token + "\": \"" + l.text + "\"");
  if (runA11y) {
    const res = await new AxeBuilder({ page }).withTags(axeTags).analyze();
    stateRec.axeViolations = res.violations.length;
    for (const v of res.violations) {
      const aaaOnly = v.tags.some(function (t) { return /aaa$/.test(t); }) && !v.tags.some(function (t) { return /^wcag2\d?a{1,2}$/.test(t); });
      const first = v.nodes[0];
      recordFail(width, state, "axe:" + v.id, (aaaOnly ? "[AAA] " : "") + v.help + " (" + v.nodes.length + " nodes, e.g. " + (first ? first.target.flat().join(" ") : "") + ")");
    }
  }
  summary.states.push(stateRec);
}

async function buildCompare(browser, width, height, actualPath, ref) {
  let refData;
  if (/^(https?|file):\/\//.test(ref)) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const p = await ctx.newPage();
    await p.goto(ref, { waitUntil: "networkidle", timeout: 30000 });
    const refShot = path.join(outDir, "ref-" + width + ".png");
    await p.screenshot({ path: refShot, fullPage });
    await ctx.close();
    refData = "data:image/png;base64," + fs.readFileSync(refShot).toString("base64");
  } else {
    const ext = path.extname(ref).toLowerCase().replace(".", "") || "png";
    const mime = ext === "jpg" ? "jpeg" : ext;
    refData = "data:image/" + mime + ";base64," + fs.readFileSync(path.resolve(ref)).toString("base64");
  }
  const actualData = "data:image/png;base64," + fs.readFileSync(actualPath).toString("base64");
  const sheetWidth = Math.min(width * 2 + 64, 2400);
  const ctx = await browser.newContext({ viewport: { width: sheetWidth, height: 900 } });
  const p = await ctx.newPage();
  await p.setContent(
    "<!doctype html><html><body style=\"margin:0;padding:16px;background:#e5e7eb;font:600 14px/1.4 system-ui,sans-serif;color:#111\">"
    + "<div style=\"display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start\">"
    + "<div><div style=\"margin-bottom:6px\">Reference (" + width + "px)</div><img src=\"" + refData + "\" style=\"width:100%;border:1px solid #9ca3af;background:#fff;display:block\"></div>"
    + "<div><div style=\"margin-bottom:6px\">Actual (" + width + "px)</div><img src=\"" + actualData + "\" style=\"width:100%;border:1px solid #9ca3af;background:#fff;display:block\"></div>"
    + "</div></body></html>"
  );
  const cmpPath = path.join(outDir, "compare-" + width + ".png");
  await p.screenshot({ path: cmpPath, fullPage: true });
  await ctx.close();
  summary.shots.push(cmpPath);
}
