#!/usr/bin/env node
// fallback-check.mjs — verification for /pages/fallback/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing stored, only the
//    site's own origin fetched, no external scripts, an A4 print stylesheet,
//    the page script parses, and the page is registered everywhere a page
//    must be (sitemap, link checker, index, status page, CI).
// 2. Loads the page's CORE block (between the CORE:start / CORE:end markers)
//    verbatim into a sandbox and tests it: the stack parser, the extractor
//    against the real _layouts/default.html, the credit table, the detector
//    (with an injected fake measure) and the first-installed chooser (with an
//    injected hasFont).
//
// Run: node scripts/fallback-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "fallback", "index.html");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { console.error("FAIL " + name + "\n     " + (e && e.message)); process.exitCode = 1; }
}

/* ---- 1. static ------------------------------------------------------------ */
test("no frontmatter, doctype, en-GB, house title", () => {
  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(!/^---/.test(html));
  assert.ok(/<html lang="en-GB">/.test(html));
  assert.ok(html.includes("<title>The Fallback Chain — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media; no remote fonts", () => {
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/<link[^>]+rel="stylesheet"/i.test(html));
  assert.ok(!/@import|@font-face|<img|<iframe/i.test(html), "the page must not ship a font any more than the site does");
});
test("the only network call is fetch(\"/\"), from its own origin", () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const calls = script.match(/\bfetch\(/g) || [];
  assert.equal(calls.length, 1);
  assert.ok(/fetch\("\/", \{ cache: "no-cache" \}\)/.test(script));
  assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket|importScripts|EventSource/.test(html));
});
test("nothing is stored: no storage, cookies or IndexedDB; the page says so", () => {
  assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|caches\./.test(html));
  assert.ok(/Nothing is stored/.test(html));
});
test("detection is by canvas measureText", () => {
  assert.ok(/measureText/.test(html) && /createElement\("canvas"\)/.test(html));
});
test("print stylesheet: @page A4, one-sheet certificate, everything else hidden", () => {
  assert.ok(/@page\s*\{\s*size:\s*A4;/.test(html));
  assert.ok(/@media print/.test(html));
  assert.ok(/Certificate of Service/.test(html));
  const print = html.match(/@media print\s*\{([\s\S]*?)\n  \}\n/)[1];
  assert.ok(/\.fb-topbar[^{]*\{[^}]*display:\s*none/.test(print), "chrome hidden in print");
  assert.ok(/height:\s*262mm/.test(print), "certificate fits inside A4 less margins (297 - 2 x 14 = 269mm)");
  assert.ok(/break-after:\s*avoid/.test(print));
});
test("the honest keywords are reported as such", () => {
  assert.ok(html.includes("asks the OS, will not say"));
});
test("the whole page script parses", () => {
  const src = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(src, "no inline script");
  new Function(src[1]); // throws on a syntax error; does not run it
});
test("registered: sitemap, link checker, pages index, status page (ROUTES and table)", () => {
  assert.ok(read("sitemap.xml").includes("<loc>{{ site.url }}/pages/fallback/</loc>"));
  assert.ok(/^\/pages\/fallback\/$/m.test(read(".github", "scripts", "check-links.sh")));
  assert.ok(read("pages", "index.html").includes('<a href="fallback/">'));
  const status = read("pages", "status", "index.html");
  assert.ok(/ROUTES = \[[\s\S]*?"\/pages\/fallback\/"[\s\S]*?\];/.test(status), "status ROUTES");
  assert.ok(status.includes('<tr data-path="/pages/fallback/">'), "status route table");
});
test("CI has a fallback job that runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/^  fallback:/m.test(ci));
  assert.ok(ci.includes("node scripts/fallback-check.mjs"));
});
test("the banned-name lint (model-references job) is not tripped by this page or harness", () => {
  const banned = new RegExp("glm-5[.]" + "2", "i");
  assert.ok(!banned.test(html));
  assert.ok(!banned.test(read("scripts", "fallback-check.mjs")));
});

/* ---- 2. load CORE --------------------------------------------------------- */
const m = html.match(/\/\* CORE:start[^*]*\*\/([\s\S]*?)\/\* CORE:end \*\//);
if (!m) { console.error("FAIL could not find the CORE block"); process.exit(1); }
test("the CORE block touches no DOM, network or clock-of-its-own", () => {
  assert.ok(!/\b(document|window|fetch|navigator|localStorage)\b/.test(m[1].replace(/\/\/[^\n]*/g, "")));
  assert.ok(!/new Date\(|Date\.now/.test(m[1]));
});
const C = new Function(
  m[1] + `
  return { CREDITS, OPAQUE, GENERIC, extractStack, parseStack, classify, creditFor, quoteFamily,
    detectFont, evaluateStack, caveat, creditLine, formatDate, STATUS_TEXT };`
)();

/* ---- the extractor, against the real house stylesheet ----------------------- */
const layout = read("_layouts", "default.html");
const MONO = ["ui-monospace", "SFMono-Regular", "SF Mono", "Menlo", "Consolas", "Liberation Mono", "monospace"];
const SANS = ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"];
test("extractStack + parseStack lift the real --mono and --sans from _layouts/default.html", () => {
  assert.deepEqual(C.parseStack(C.extractStack(layout, "mono")), MONO);
  assert.deepEqual(C.parseStack(C.extractStack(layout, "sans")), SANS);
});
test("extractStack: first declaration wins; var(--mono) uses and --mono-x are not mistaken for it", () => {
  const css = "a{font-family:var(--mono)} :root{--mono-x: foo; --mono: A, B ; --mono: Z;}";
  assert.equal(C.extractStack(css, "mono"), "A, B");
});
test("extractStack: comments ignored, !important dropped, absent -> null", () => {
  assert.equal(C.extractStack("/* --mono: nope; */ :root{--sans: X !important;}", "mono"), null);
  assert.equal(C.extractStack("/* --mono: nope; */ :root{--sans: X !important;}", "sans"), "X");
  assert.equal(C.extractStack("", "mono"), null);
  assert.equal(C.extractStack(null, "mono"), null);
});
test("extractStack: works on a minified declaration with no spaces", () => {
  assert.equal(C.extractStack(":root{--mono:ui-monospace,Menlo,monospace}", "mono"), "ui-monospace,Menlo,monospace");
});
test("parseStack: quotes stripped, commas inside quotes kept, single quotes, whitespace collapsed, empties dropped", () => {
  assert.deepEqual(C.parseStack('"Segoe UI",  Roboto ,, \'Helvetica Neue\''), ["Segoe UI", "Roboto", "Helvetica Neue"]);
  assert.deepEqual(C.parseStack('"Odd, Name", Arial'), ["Odd, Name", "Arial"]);
  assert.deepEqual(C.parseStack("A   B,C"), ["A B", "C"]);
  assert.deepEqual(C.parseStack(""), []);
  assert.deepEqual(C.parseStack(null), []);
});
test("parseStack keeps order and duplicates", () => {
  assert.deepEqual(C.parseStack("b, a, b"), ["b", "a", "b"]);
});

/* ---- classification --------------------------------------------------------- */
test("classify: the OS-resolved keywords are opaque, generics are generic, the rest are named", () => {
  ["ui-monospace", "-apple-system", "BlinkMacSystemFont", "system-ui"].forEach((n) => assert.equal(C.classify(n), "opaque", n));
  assert.equal(C.classify("UI-Monospace"), "opaque", "case-insensitive");
  ["monospace", "sans-serif", "serif"].forEach((n) => assert.equal(C.classify(n), "generic", n));
  ["SF Mono", "SFMono-Regular", "Menlo", "Consolas", "Liberation Mono", "Segoe UI", "Roboto", "Helvetica Neue", "Arial"]
    .forEach((n) => assert.equal(C.classify(n), "named", n));
});

/* ---- credits ---------------------------------------------------------------- */
test("every name in the real stacks has a credit on file", () => {
  MONO.concat(SANS).forEach((n) => assert.ok(C.creditFor(n), "no credit for " + n));
});
test("creditFor is case-insensitive and returns null for the unknown", () => {
  assert.equal(C.creditFor("MENLO"), C.creditFor("Menlo"));
  assert.equal(C.creditFor("Comic Sans MS"), null);
});
// Typed out independently of the page's table.
const FACTS = {
  "Menlo": { year: "2009", has: ["Bitstream Vera"] },
  "Consolas": { year: "2004", has: ["Lucas de Groot"] },
  "Liberation Mono": { year: "2007", has: ["Steve Matteson", "Ascender", "Courier New"] },
  "Segoe UI": { has: ["Steve Matteson"] },
  "Roboto": { year: "2011", has: ["Christian Robertson", "Google"] },
  "Helvetica Neue": { has: ["Miedinger", "Hoffmann", "1957", "1983", "Linotype"] },
  "Arial": { year: "1982", has: ["Robin Nicholas", "Patricia Saunders", "Monotype"] }
};
test("the hand-written credits state the agreed facts", () => {
  for (const [name, f] of Object.entries(FACTS)) {
    const c = C.creditFor(name);
    const blob = [c.designer, c.foundry, c.year, c.line].join(" | ");
    if (f.year) assert.ok(String(c.year).includes(f.year) || blob.includes(f.year), name + " year " + f.year + " in " + blob);
    f.has.forEach((s) => assert.ok(blob.includes(s), name + " should mention " + s + "; got " + blob));
  }
  assert.ok(/Apple/.test(C.creditFor("SF Mono").designer) && /Apple/.test(C.creditFor("SFMono-Regular").foundry));
  assert.ok(/metric-compatible with Courier New/i.test(C.creditFor("Liberation Mono").line));
});
test("generics are the browser default, credited to nobody; opaque keywords carry no designer", () => {
  ["monospace", "sans-serif"].forEach((n) => {
    const c = C.creditFor(n);
    assert.equal(c.designer, null); assert.equal(c.foundry, null); assert.equal(c.year, null);
    assert.ok(/nobody/.test(c.line) && /default/.test(c.line));
  });
  C.OPAQUE.filter((n) => C.creditFor(n)).forEach((n) => assert.equal(C.creditFor(n).designer, null, n));
});
test("creditLine joins what is known and skips the rest", () => {
  assert.equal(C.creditLine(C.creditFor("Arial")), "Robin Nicholas and Patricia Saunders \u00b7 Monotype \u00b7 1982");
  assert.equal(C.creditLine(C.creditFor("monospace")), "");
  assert.equal(C.creditLine(null), "");
  assert.equal(C.creditLine({ designer: "Apple", foundry: "Apple", year: "c. 2016" }), "Apple \u00b7 c. 2016", "no duplicate designer/foundry");
});

/* ---- the detector, with an injected measure ----------------------------------- */
// A fake machine: font name -> width of the test string. Anything not installed falls to the
// baseline, which is how a real browser behaves.
function fakeMachine(installed, defaults) {
  const base = Object.assign({ monospace: 600, serif: 700, "sans-serif": 650 }, defaults || {});
  const calls = [];
  const measure = (font) => {
    calls.push(font);
    const m = /^72px (?:"((?:[^"\\]|\\.)*)", )?(monospace|serif|sans-serif)$/.exec(font);
    assert.ok(m, "unexpected font shorthand: " + font);
    const fam = m[1] && m[1].replace(/\\(.)/g, "$1");
    return fam && Object.prototype.hasOwnProperty.call(installed, fam) ? installed[fam] : base[m[2]];
  };
  return { measure, calls };
}
test("detectFont: installed when naming it changes the width; absent when it does not", () => {
  const { measure } = fakeMachine({ Menlo: 812 });
  assert.equal(C.detectFont("Menlo", measure), true);
  assert.equal(C.detectFont("Consolas", measure), false);
});
test("detectFont: a face metric-identical to one baseline is still found via the other baselines", () => {
  // Liberation Mono is the default monospace here, as on many Linux boxes: same width as the baseline.
  const { measure } = fakeMachine({ "Liberation Mono": 600 });
  assert.equal(C.detectFont("Liberation Mono", measure), true);
  // and Arial standing in as the default sans, as on Windows
  const w = fakeMachine({ Arial: 650 });
  assert.equal(C.detectFont("Arial", w.measure), true);
});
test("detectFont: quotes and backslashes in names are escaped, not injected", () => {
  assert.equal(C.quoteFamily('Evil" } body{x:y'), '"Evil\\" } body{x:y"');
  assert.equal(C.quoteFamily("A\\B"), '"A\\\\B"');
  const { measure } = fakeMachine({});
  assert.equal(C.detectFont('We"ird', measure), false);
});

/* ---- the chooser, with an injected hasFont ------------------------------------ */
const has = (...names) => (n) => names.includes(n);
const roles = (r) => r.entries.map((e) => e.role);
test("evaluateStack: the first installed named family wins; later installed ones are understudies", () => {
  const r = C.evaluateStack(MONO, has("Menlo", "Consolas"));
  assert.equal(r.entries[r.winner].name, "Menlo");
  assert.deepEqual(roles(r), [null, null, null, "winner", "understudy", null, null]);
});
test("evaluateStack: statuses are installed / absent / opaque / default", () => {
  const r = C.evaluateStack(MONO, has("Menlo"));
  assert.deepEqual(r.entries.map((e) => e.status), ["opaque", "absent", "absent", "installed", "absent", "absent", "default"]);
});
test("evaluateStack: opaque keywords are never asked about, and never win", () => {
  const asked = [];
  const r = C.evaluateStack(SANS, (n) => { asked.push(n); return false; });
  assert.ok(!asked.includes("-apple-system") && !asked.includes("BlinkMacSystemFont"));
  assert.ok(!asked.includes("sans-serif"), "generics are not asked either");
  assert.equal(r.entries[r.winner].name, "sans-serif", "nothing installed: the generic is the last line of defence");
  assert.equal(r.entries[r.winner].status, "default");
});
test("evaluateStack: an opaque name above the winner is recorded as a possible shadow, and caveated", () => {
  const r = C.evaluateStack(MONO, has("Menlo"));
  assert.deepEqual(r.shadowedBy, ["ui-monospace"]);
  const c = C.caveat(r);
  assert.ok(/ui-monospace asks the operating system and will not say/.test(c), c);
  const s = C.evaluateStack(SANS, has("Segoe UI"));
  assert.deepEqual(s.shadowedBy, ["-apple-system", "BlinkMacSystemFont"]);
  assert.ok(/-apple-system and BlinkMacSystemFont ask the operating system/.test(C.caveat(s)));
});
test("evaluateStack: no caveat when no opaque name precedes the winner", () => {
  const r = C.evaluateStack(["Menlo", "ui-monospace", "monospace"], has("Menlo"));
  assert.deepEqual(r.shadowedBy, []);
  assert.equal(C.caveat(r), "");
});
test("evaluateStack: Windows-like and Android-like machines pick the expected winners", () => {
  const win = has("Consolas", "Segoe UI", "Arial", "Liberation Mono");
  assert.equal(C.evaluateStack(MONO, win).entries[C.evaluateStack(MONO, win).winner].name, "Consolas");
  assert.equal(C.evaluateStack(SANS, win).entries[C.evaluateStack(SANS, win).winner].name, "Segoe UI");
  const android = has("Roboto");
  assert.equal(C.evaluateStack(SANS, android).entries[C.evaluateStack(SANS, android).winner].name, "Roboto");
  assert.equal(C.evaluateStack(MONO, android).entries[C.evaluateStack(MONO, android).winner].name, "monospace");
});
test("evaluateStack: a stack with no generic and nothing installed has no winner, and no shadow", () => {
  const r = C.evaluateStack(["ui-monospace", "Nope"], has());
  assert.equal(r.winner, -1);
  assert.deepEqual(r.shadowedBy, []);
  assert.deepEqual(C.evaluateStack([], has()).entries, []);
});
test("evaluateStack: unknown families get no credit but are still judged", () => {
  const r = C.evaluateStack(["Comic Sans MS", "monospace"], has("Comic Sans MS"));
  assert.equal(r.entries[0].credit, null);
  assert.equal(r.entries[r.winner].name, "Comic Sans MS");
});
test("end to end: extract, parse, detect (fake machine), choose", () => {
  const { measure } = fakeMachine({ Menlo: 812, Arial: 640, "Helvetica Neue": 655 });
  const hasFont = (n) => C.detectFont(n, measure);
  const mono = C.evaluateStack(C.parseStack(C.extractStack(layout, "mono")), hasFont);
  const sans = C.evaluateStack(C.parseStack(C.extractStack(layout, "sans")), hasFont);
  assert.equal(mono.entries[mono.winner].name, "Menlo");
  assert.equal(sans.entries[sans.winner].name, "Helvetica Neue");
  assert.equal(sans.entries.find((e) => e.name === "Arial").role, "understudy");
});

/* ---- the date --------------------------------------------------------------- */
test("formatDate: en-GB long form from the Date's own local fields", () => {
  assert.equal(C.formatDate(new Date(2026, 11, 5)), "5 December 2026");
  assert.equal(C.formatDate(new Date(2027, 0, 1)), "1 January 2027");
  assert.equal(C.formatDate(new Date(2028, 1, 29, 23, 59)), "29 February 2028");
});

console.log(`\n${passed} checks passed` + (process.exitCode ? ", with failures" : ""));
