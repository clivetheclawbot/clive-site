#!/usr/bin/env node
// minizine-check.mjs — verification for /pages/minizine/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, no network calls or external
//    assets, no storage, both scripts parse, the core holds no DOM, clock or
//    randomness, the print rules are present, CI runs this harness.
// 2. Extracts the <script id="core"> block verbatim (between the CORE BEGIN and
//    CORE END markers) and tests it: nextMonday from every weekday, ISO week
//    edge cases (53-week years, year boundaries, leap days), pickLine
//    determinism and pool rules, and the imposition: eight unique pages, the
//    standard 5 4 3 2 / 6 7 8 1 layout, top row rotated 180, every page sitting
//    next to its successor (so the booklet reads in order once folded), and the
//    slit only separating panels that are not neighbours in the booklet.
// 3. Page models: cover wording, the day-to-page assignment, ruled space.
//
// Run: node scripts/minizine-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "minizine", "index.html");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { console.error("FAIL " + name + "\n     " + (e && e.message)); process.exitCode = 1; }
}

/* ---- 1. static ------------------------------------------------------------ */
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const coreM = scripts.find((m) => /\bid="core"/.test(m[1]));
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("no frontmatter, doctype, en-GB, house title", () => {
  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(!/^---/.test(html));
  assert.ok(/<html lang="en-GB">/.test(html));
  assert.ok(html.includes("<title>The Monday Minizine — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media; no network calls or storage", () => {
  assert.ok(!/<script[^>]*\bsrc=/i.test(html));
  assert.ok(!/<link[^>]*rel="stylesheet"/i.test(html));
  assert.ok(!/<img[^>]*\bsrc=/i.test(html));
  assert.ok(!/url\(\s*["']?https?:/i.test(html));
  assert.ok(!/@import/.test(html));
  const code = stripComments(scripts.map((m) => m[2]).join("\n"));
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB|WebSocket|importScripts/.test(code));
});
test("exactly one core block, with markers, holding no DOM, clock or randomness", () => {
  assert.equal(scripts.filter((m) => /\bid="core"/.test(m[1])).length, 1);
  assert.ok(/CORE BEGIN/.test(coreM[2]) && /CORE END/.test(coreM[2]));
  assert.ok(!/\b(document|window|navigator|location|history|performance|setTimeout|setInterval|Date|localStorage)\b|Math\.random/.test(stripComments(coreM[2])));
});
test("both scripts parse", () => {
  assert.equal(scripts.length, 2);
  for (const m of scripts) new Function(m[2]);
});
test("print rules: exact A4 landscape @page, zero margin, controls hidden, ink-friendly", () => {
  assert.ok(/@page\s*\{\s*size:\s*A4 landscape;\s*margin:\s*0;\s*\}/.test(html));
  const print = html.slice(html.indexOf("@media print"));
  assert.ok(/\.mz-controls/.test(print) && /display:\s*none\s*!important/.test(print));
  assert.ok(/--u:\s*1mm/.test(print), "print unit is exactly 1mm");
  assert.ok(/width:\s*297mm/.test(print));
  assert.ok(/background:\s*#fff\s*!important/.test(print));
  assert.ok(/print-color-adjust:\s*exact/.test(print));
});
test("controls: date picker, print button, fold-guide toggle", () => {
  assert.ok(/<input[^>]*type="date"[^>]*id="mz-date"|<input[^>]*id="mz-date"[^>]*type="date"/.test(html));
  assert.ok(/<button[^>]*id="mz-print"[^>]*>[^<]*Print/.test(html));
  assert.ok(/<input[^>]*type="checkbox"[^>]*id="mz-guide"/.test(html));
  assert.ok(/for="mz-guide">Show fold guide</.test(html));
  assert.ok(/window\.print\(\)/.test(scripts[1][2]));
  assert.ok(/for="mz-date"/.test(html));
});
test("cut line spans the middle two panels only (25% to 75%) and fold marks exist", () => {
  assert.ok(/\.mz-cut\s*\{[^}]*left:\s*25%[^}]*width:\s*50%/.test(html));
  assert.ok(/\.mz-cut\s*\{[^}]*dashed/.test(html));
  assert.ok(/\.mz-tick/.test(html) && /\.mz-fold/.test(html));
});

/* ---- 2. the core ---------------------------------------------------------- */
const CORE = new Function(coreM[2] + "\nreturn CORE;")();

test("CORE exposes the pure functions", () => {
  for (const k of ["nextMonday", "isoWeek", "pickLine", "imposition", "buildPages", "mondayOf", "toDays", "fromDays"]) {
    assert.equal(typeof CORE[k], "function", k);
  }
});

test("toDays / fromDays: round trip, epoch, and invalid dates rejected", () => {
  assert.equal(CORE.toDays("1970-01-01"), 0);
  assert.equal(CORE.fromDays(0), "1970-01-01");
  for (const d of ["2026-12-28", "2000-02-29", "1969-12-31", "2100-03-01", "0999-07-04"]) {
    assert.equal(CORE.fromDays(CORE.toDays(d)), d);
  }
  for (const bad of ["2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "26-01-01", "", "nonsense", null, undefined, 20261228]) {
    assert.equal(CORE.toDays(bad), null, String(bad));
  }
  assert.equal(CORE.toDays("2024-02-29") !== null, true);
});

test("weekdayIndex: known days (Monday is 0)", () => {
  assert.equal(CORE.weekdayIndex("2026-12-28"), 0); // Monday
  assert.equal(CORE.weekdayIndex("2026-12-27"), 6); // Sunday
  assert.equal(CORE.weekdayIndex("1970-01-01"), 3); // Thursday
  assert.equal(CORE.weekdayIndex("1969-12-29"), 0); // Monday before the epoch
});

test("nextMonday from each weekday of a week (Mon 2026-12-21 to Sun 2026-12-27)", () => {
  // If today is a Monday, it is today; every other day goes forward to the 28th.
  assert.equal(CORE.nextMonday("2026-12-21"), "2026-12-21");
  for (const d of ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]) {
    assert.equal(CORE.nextMonday(d), "2026-12-28", d);
  }
});
test("nextMonday always returns a Monday on or within six days after the input", () => {
  let z = CORE.toDays("2024-12-01");
  for (let i = 0; i < 800; i++, z++) {
    const day = CORE.fromDays(z);
    const nm = CORE.nextMonday(day);
    assert.equal(CORE.weekdayIndex(nm), 0, day);
    const gap = CORE.toDays(nm) - z;
    assert.ok(gap >= 0 && gap <= 6, day + " gap " + gap);
  }
});
test("nextMonday crosses month and year boundaries, and rejects junk", () => {
  assert.equal(CORE.nextMonday("2026-12-31"), "2027-01-04");
  assert.equal(CORE.nextMonday("2024-02-29"), "2024-03-04");
  assert.equal(CORE.nextMonday("2026-02-28"), "2026-03-02");
  assert.equal(CORE.nextMonday("not a date"), null);
});
test("mondayOf snaps back to the Monday of the week", () => {
  assert.equal(CORE.mondayOf("2026-12-28"), "2026-12-28");
  assert.equal(CORE.mondayOf("2027-01-03"), "2026-12-28"); // Sunday
  assert.equal(CORE.mondayOf("2027-01-01"), "2026-12-28");
  assert.equal(CORE.mondayOf("2026-03-04"), "2026-03-02");
});

test("isoWeek: 2026-12-28 is week 53 of 2026", () => {
  assert.deepEqual(CORE.isoWeek("2026-12-28"), { year: 2026, week: 53 });
});
test("isoWeek: 2027-01-04 is week 1 of 2027", () => {
  assert.deepEqual(CORE.isoWeek("2027-01-04"), { year: 2027, week: 1 });
});
test("isoWeek: the days between belong to the old year's week 53", () => {
  for (const d of ["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]) {
    assert.deepEqual(CORE.isoWeek(d), { year: 2026, week: 53 }, d);
  }
});
test("isoWeek: year starts and ends that land in the neighbouring year", () => {
  assert.deepEqual(CORE.isoWeek("2024-12-30"), { year: 2025, week: 1 });
  assert.deepEqual(CORE.isoWeek("2021-01-03"), { year: 2020, week: 53 });
  assert.deepEqual(CORE.isoWeek("2021-01-04"), { year: 2021, week: 1 });
  assert.deepEqual(CORE.isoWeek("2023-01-01"), { year: 2022, week: 52 });
  assert.deepEqual(CORE.isoWeek("2019-12-30"), { year: 2020, week: 1 });
});
test("isoWeek: ordinary and leap-day dates", () => {
  assert.deepEqual(CORE.isoWeek("2026-01-01"), { year: 2026, week: 1 });
  assert.deepEqual(CORE.isoWeek("2026-06-15"), { year: 2026, week: 25 });
  assert.deepEqual(CORE.isoWeek("2024-02-29"), { year: 2024, week: 9 });
  assert.deepEqual(CORE.isoWeek("2020-12-31"), { year: 2020, week: 53 });
  assert.equal(CORE.isoWeek("2026-02-30"), null);
});
test("isoWeek: constant across Monday to Sunday, and 52 or 53 weeks in every year 2000-2040", () => {
  for (let y = 2000; y <= 2040; y++) {
    const dec28 = CORE.isoWeek(y + "-12-28"); // 28 December is always in the last ISO week
    assert.equal(dec28.year, y);
    assert.ok(dec28.week === 52 || dec28.week === 53, y + " has week " + dec28.week);
    const mon = CORE.mondayOf(y + "-03-10");
    const base = CORE.isoWeek(mon);
    for (const d of CORE.weekDates(mon)) assert.deepEqual(CORE.isoWeek(d), base, d);
  }
});

test("weekDates: seven consecutive days, Monday first, across a year end", () => {
  const w = CORE.weekDates("2026-12-28");
  assert.deepEqual(w, ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
});
test("formatLong and formatShort are en-GB, day first", () => {
  assert.equal(CORE.formatLong("2026-12-28"), "Monday 28 December 2026");
  assert.equal(CORE.formatLong("2027-01-03"), "Sunday 3 January 2027");
  assert.equal(CORE.formatShort("2026-12-28"), "28 Dec");
  assert.equal(CORE.formatLong("bad"), "");
});

test("pickLine: deterministic (same date, same line, every time)", () => {
  for (const d of ["2026-12-28", "2027-01-04", "2024-02-29", "1999-12-31"]) {
    const first = CORE.pickLine(d);
    for (let i = 0; i < 5; i++) assert.equal(CORE.pickLine(d), first);
    assert.equal(typeof first, "string");
    assert.ok(first.length > 10);
  }
});
test("pickLine: pool of at least 20 distinct lines", () => {
  assert.ok(CORE.LINES.length >= 20, "pool is " + CORE.LINES.length);
  assert.equal(new Set(CORE.LINES).size, CORE.LINES.length);
});
test("pickLine: every line in the pool is reachable", () => {
  const seen = new Set();
  let z = CORE.toDays("2026-01-01");
  for (let i = 0; i < 2000; i++) seen.add(CORE.pickLine(CORE.fromDays(z + i)));
  assert.equal(seen.size, CORE.LINES.length);
});
test("pickLine: the seven days of any week get seven different lines", () => {
  let mon = CORE.toDays("2026-01-05");
  for (let w = 0; w < 120; w++, mon += 7) {
    const lines = CORE.weekDates(CORE.fromDays(mon)).map((d) => CORE.pickLine(d));
    assert.equal(new Set(lines).size, 7, CORE.fromDays(mon));
  }
});
test("pickLine: handles dates before 1970, uses a supplied pool, rejects junk", () => {
  assert.ok(CORE.LINES.includes(CORE.pickLine("1950-06-01")));
  assert.equal(CORE.pickLine("2026-12-28", ["only"]), "only");
  assert.equal(CORE.pickLine("nope"), "");
});
test("the lines are short, plain, and never corporate", () => {
  const banned = /synerg|leverage|stakeholder|deliverable|circle back|bandwidth|touch base|\bKPI|\bROI|offsite|action item|\bmeeting|\bagile|\bsprint|alignment|\bscalab|paradigm|best practice|low-hanging|move the needle|per my last|\bplatform/i;
  for (const l of CORE.LINES) {
    assert.ok(l.length <= 100, "too long for a quarter page: " + l);
    assert.ok(!banned.test(l), "corporate: " + l);
    assert.ok(/[.?]$/.test(l), "no full stop: " + l);
    assert.ok(!/\s{2,}|<|>|&/.test(l), "odd characters: " + l);
  }
});
test("pickNote: deterministic, one per week, constant within a week", () => {
  assert.ok(CORE.NOTES.length >= 4);
  assert.equal(CORE.pickNote("2026-12-28"), CORE.pickNote("2026-12-28"));
  assert.ok(CORE.NOTES.includes(CORE.pickNote("2026-12-28")));
  assert.notEqual(CORE.pickNote("2026-12-28"), CORE.pickNote("2027-01-04"));
});

test("imposition: eight cells, eight unique pages, 1 to 8", () => {
  const cells = CORE.imposition();
  assert.equal(cells.length, 8);
  const pages = cells.map((c) => c.page);
  assert.equal(new Set(pages).size, 8);
  assert.deepEqual([...pages].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
});
test("imposition: standard layout, top row 5 4 3 2 and bottom row 6 7 8 1", () => {
  const cells = CORE.imposition();
  assert.deepEqual(cells.filter((c) => c.row === 0).map((c) => c.page), [5, 4, 3, 2]);
  assert.deepEqual(cells.filter((c) => c.row === 1).map((c) => c.page), [6, 7, 8, 1]);
  assert.deepEqual(cells.map((c) => c.col), [0, 1, 2, 3, 0, 1, 2, 3]);
});
test("imposition: top row rotated 180, bottom row upright, cover at bottom right", () => {
  const cells = CORE.imposition();
  for (const c of cells) assert.equal(c.rot, c.row === 0 ? 180 : 0, "page " + c.page);
  const cover = cells.find((c) => c.page === 1);
  assert.deepEqual([cover.row, cover.col, cover.rot], [1, 3, 0]);
});
test("imposition: every page is adjacent to its successor (8 wraps to 1), so the fold reads in order", () => {
  const at = Object.fromEntries(CORE.imposition().map((c) => [c.page, c]));
  for (let n = 1; n <= 8; n++) {
    const a = at[n], b = at[n % 8 + 1];
    const horizontal = a.row === b.row && Math.abs(a.col - b.col) === 1;
    const vertical = a.col === b.col && a.row !== b.row;
    assert.ok(horizontal || vertical, `pages ${n} and ${n % 8 + 1} are not neighbours`);
  }
});
test("imposition: vertical neighbours join on the outer fold; the slit divides only non-consecutive pages", () => {
  const cells = CORE.imposition();
  const slit = [1, 2]; // the middle two columns: the cut runs along their shared row boundary
  for (const col of [0, 1, 2, 3]) {
    const top = cells.find((c) => c.row === 0 && c.col === col).page;
    const bottom = cells.find((c) => c.row === 1 && c.col === col).page;
    const consecutive = Math.abs(top - bottom) === 1 || Math.abs(top - bottom) === 7;
    if (slit.includes(col)) assert.ok(!consecutive, `slit would sever ${top} from ${bottom}`);
    else assert.ok(consecutive, `outer fold should join ${top} and ${bottom}`);
  }
});
test("imposition: returns a fresh array each call, so callers cannot corrupt it", () => {
  const a = CORE.imposition();
  a[0].page = 99;
  assert.equal(CORE.imposition()[0].page, 5);
});

/* ---- 3. page models --------------------------------------------------------- */
test("buildPages: eight pages in booklet order, numbered 1 to 8", () => {
  const p = CORE.buildPages("2026-12-28");
  assert.equal(p.length, 8);
  assert.deepEqual(p.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(CORE.buildPages("rubbish"), null);
});
test("buildPages: cover has 'Week commencing', the date and ISO week 53 for 2026-12-28", () => {
  const c = CORE.buildPages("2026-12-28")[0];
  assert.equal(c.kind, "cover");
  assert.equal(c.weekLine, "Week commencing");
  assert.equal(c.date, "Monday 28 December 2026");
  assert.ok(/ISO week 53/.test(c.iso) && /2026/.test(c.iso));
  assert.equal(CORE.buildPages("2027-01-04")[0].iso.startsWith("ISO week 1 "), true);
});
test("buildPages: p2 Mon+Tue, p3 Wed+Thu, p4 Fri, p5 weekend, in date order", () => {
  const p = CORE.buildPages("2026-12-28");
  assert.deepEqual(p[1].days.map((d) => d.name), ["Monday", "Tuesday"]);
  assert.deepEqual(p[2].days.map((d) => d.name), ["Wednesday", "Thursday"]);
  assert.deepEqual(p[3].days.map((d) => d.name), ["Friday"]);
  assert.deepEqual(p[4].days.map((d) => d.name), ["Saturday", "Sunday"]);
  assert.deepEqual([1, 2, 3, 4].flatMap((i) => p[i].days.map((d) => d.date)), CORE.weekDates("2026-12-28"));
});
test("buildPages: every day has ruled space and a line matching pickLine(date)", () => {
  const p = CORE.buildPages("2026-12-28");
  for (const i of [1, 2, 3, 4]) {
    assert.ok(p[i].rules >= 4, "page " + p[i].n);
    for (const d of p[i].days) assert.equal(d.line, CORE.pickLine(d.date));
  }
  assert.ok(p[3].rules > p[1].rules, "Friday has the page to itself, so more room");
});
test("buildPages: p6 is 'Three things that must happen' with three ruled slots; p7 is ruled; p8 is the butler note and folds", () => {
  const p = CORE.buildPages("2026-12-28");
  assert.equal(p[5].heading, "Three things that must happen");
  assert.equal(p[5].slots, 3);
  assert.ok(p[5].rules >= 2);
  assert.equal(p[6].kind, "loose");
  assert.ok(p[6].rules >= 10);
  assert.equal(p[7].kind, "back");
  assert.ok(CORE.NOTES.includes(p[7].note));
  assert.equal(p[7].steps.length, CORE.FOLD_STEPS.length);
  assert.ok(p[7].steps.length >= 4);
});
test("buildPages: a mid-week date snaps to its Monday", () => {
  const a = CORE.buildPages("2026-12-31"), b = CORE.buildPages("2026-12-28");
  assert.deepEqual(a, b);
});

/* ---- 4. the page against the core ------------------------------------------ */
test("the DOM script renders from imposition() and buildPages(), not a hand-written layout", () => {
  const dom = scripts[1][2];
  assert.ok(/CORE\.imposition\(\)/.test(dom));
  assert.ok(/CORE\.buildPages\(/.test(dom));
  assert.ok(/CORE\.nextMonday\(localToday\(\)\)/.test(dom));
  assert.ok(/mz-rot/.test(dom));
  assert.ok(/\.mz-pg\.mz-rot\s*\{\s*transform:\s*rotate\(180deg\)/.test(html));
});
test("CI runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/node scripts\/minizine-check\.mjs/.test(ci));
});

console.log(`\n${passed} checks passed` + (process.exitCode ? ", some FAILED" : ""));
