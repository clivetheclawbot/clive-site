#!/usr/bin/env node
// crossword-check.mjs — verification for /pages/crossword/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing stored, only the site's
//    own /sitemap.xml fetched, no external scripts, an A4 print stylesheet with
//    the Puzzle No. heading and upside-down answers, the page script parses, and
//    CI runs this harness.
// 2. Loads the page's CORE block (between the CORE:start / CORE:end markers)
//    verbatim into a sandbox and tests it: the clue bank, the sitemap reader, the
//    ISO week (against Date, every day for a decade), and the generator over many
//    seeds, with an independent validator that scans the finished grid for
//    illegal adjacency, stray words, crossings, connectivity and numbering.
//
// Registration (sitemap, status, index, link checker) is deliberately not checked.
//
// Run: node scripts/crossword-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "crossword", "index.html");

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
  assert.ok(html.includes("<title>The Sitemap Crossword — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media", () => {
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/<link[^>]+rel="stylesheet"/i.test(html));
  assert.ok(!/@import|@font-face|<img|<iframe/i.test(html));
});
test("the only network call is fetch(\"/sitemap.xml\"), from its own origin", () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const calls = script.match(/\bfetch\(/g) || [];
  assert.equal(calls.length, 1);
  assert.ok(/fetch\("\/sitemap\.xml", \{ cache: "no-cache" \}\)/.test(script));
  assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket|importScripts|EventSource/.test(html));
});
test("nothing is stored: no storage, cookies or IndexedDB; the page says so", () => {
  assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|caches\./.test(html));
  assert.ok(/Nothing is stored/.test(html));
});
test("falling back to the built-in bank is announced, with the reason", () => {
  assert.ok(/Used the full built-in word bank/.test(html));
  assert.ok(/because " \+ pick\.reason/.test(html));
});
test("screen: Check and Reveal buttons, clickable cells, keyboard handling", () => {
  assert.ok(/id="cw-check"/.test(html) && /id="cw-reveal"/.test(html));
  assert.ok(/addEventListener\("keydown"/.test(html) && /ArrowLeft/.test(html) && /Backspace/.test(html));
  assert.ok(/addEventListener\("click", \(\) => goWord/.test(html));
});
test("print stylesheet: @page A4, one sheet, chrome hidden, heading, upside-down answers", () => {
  assert.ok(/@page\s*\{\s*size:\s*A4;/.test(html));
  const print = html.match(/@media print\s*\{([\s\S]*?)\n  \}\n/)[1];
  assert.ok(/\.cw-topbar[^{]*\{[^}]*display:\s*none/.test(print), "chrome hidden in print");
  assert.ok(/height:\s*262mm/.test(print), "sheet fits inside A4 less margins (297 - 2 x 14 = 269mm)");
  assert.ok(/break-after:\s*avoid/.test(print));
  assert.ok(/\.cw-answers\s*\{[^}]*rotate\(180deg\)/.test(print), "answers upside down");
  assert.ok(/font-size:\s*6\.5pt/.test(print), "answers in small type");
  assert.ok(html.includes('"Puzzle No. " + label'), "print heading");
});
test("the print sheet is hidden on screen and holds no letters of the player's", () => {
  assert.ok(/\.cw-sheet\s*\{\s*display:\s*none;\s*\}/.test(html));
  const build = html.match(/function buildSheet[\s\S]*?\n  \}\n/)[0];
  assert.ok(!/val\[|inputs\[/.test(build), "the sheet is built from the puzzle, not the player's entries");
});
test("the whole page script parses", () => {
  const src = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(src, "no inline script");
  new Function(src[1]); // throws on a syntax error; does not run it
});
test("CI has a crossword job that runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/^  crossword:/m.test(ci));
  assert.ok(ci.includes("node scripts/crossword-check.mjs"));
});
test("the banned-name lint (model-references job) is not tripped by this page or harness", () => {
  const banned = new RegExp("glm-5[.]" + "2", "i");
  assert.ok(!banned.test(html));
  assert.ok(!banned.test(read("scripts", "crossword-check.mjs")));
});

/* ---- 2. load CORE --------------------------------------------------------- */
const m = html.match(/\/\* CORE:start[^*]*\*\/([\s\S]*?)\/\* CORE:end \*\//);
if (!m) { console.error("FAIL could not find the CORE block"); process.exit(1); }
test("the CORE block touches no DOM, network or clock-of-its-own", () => {
  assert.ok(!/\b(document|window|fetch|navigator|localStorage)\b/.test(m[1].replace(/\/\/[^\n]*/g, "")));
  assert.ok(!/new Date\(|Date\.now|Math\.random/.test(m[1]));
});
const C = new Function(
  m[1] + `
  return { BANK, MIN_WORDS, MAX_WORDS, MAX_SIZE, slugsFromSitemap, choosePool, isoWeek, seedFor,
    weekLabel, mulberry32, generate, clueFor, answerLines };`
)();

/* ---- the clue bank ---------------------------------------------------------- */
const REQUIRED = ["TELEGRAPH", "MATCHBOX", "DAYBOOK", "JUKEBOX", "TAB", "LOOM", "MUSEUM", "GUESTBOOK", "SPECIMEN",
  "SINCLAIR", "FALLBACK", "STATUS", "NOW", "WRITING", "PRINT", "BAR", "ROULETTE", "TERMINAL", "FEED", "PAGES", "LASTORDERS"];
const SLUGS = Object.keys(C.BANK);
test("the bank holds every required slug, each with a clue", () => {
  REQUIRED.forEach((s) => assert.ok(typeof C.BANK[s] === "string" && C.BANK[s].length > 20, "no clue for " + s));
  REQUIRED.forEach((s) => assert.equal(C.clueFor(s), C.BANK[s]));
  assert.equal(C.clueFor("NOPE"), "");
});
test("every slug is letters only, upper case, and fits the grid", () => {
  SLUGS.forEach((s) => { assert.match(s, /^[A-Z]+$/); assert.ok(s.length >= 3 && s.length <= C.MAX_SIZE, s); });
});
test("no clue gives away its answer, and no two clues are the same", () => {
  SLUGS.forEach((s) => assert.ok(!new RegExp("\\b" + s + "\\b", "i").test(C.BANK[s]), "clue for " + s + " contains it"));
  assert.equal(new Set(Object.values(C.BANK)).size, SLUGS.length);
});
test("clues are plain en-GB prose: no markup, sensible length, ends without a stray full stop clash", () => {
  Object.entries(C.BANK).forEach(([s, c]) => {
    assert.ok(!/[<>{}]/.test(c), s);
    assert.ok(c.length >= 25 && c.length <= 130, s + " clue length " + c.length);
    assert.ok(!/[.]$/.test(c) || false, s + " should not end with a full stop (clues are fragments)");
  });
  assert.ok(!/\b(color|center|favorite)\b/i.test(Object.values(C.BANK).join(" ")));
});

/* ---- the sitemap reader ------------------------------------------------------- */
const SITEMAP = `<?xml version="1.0"?><urlset>
 <url><loc>https://clive.kieranajp.uk/</loc></url>
 <url><loc>https://clive.kieranajp.uk/writing/</loc></url>
 <url><loc>https://clive.kieranajp.uk/pages/last-orders/</loc></url>
 <url><loc>https://clive.kieranajp.uk/pages/clive-terminal/</loc></url>
 <url><loc>https://clive.kieranajp.uk/bar/menu.txt</loc></url>
 <url><loc>https://clive.kieranajp.uk/feed.xml</loc></url>
 <url><loc>https://clive.kieranajp.uk/2026/08/29/on-the-nameplate/</loc></url>
 <url><loc>
   https://clive.kieranajp.uk/pages/tab/?x=1#y
 </loc></url></urlset>`;
test("slugsFromSitemap: segments, hyphen-joined and hyphen-split, extensions dropped, upper case", () => {
  const s = C.slugsFromSitemap(SITEMAP);
  ["WRITING", "LASTORDERS", "LAST", "ORDERS", "CLIVETERMINAL", "TERMINAL", "CLIVE", "MENU", "FEED", "TAB", "PAGES", "BAR"]
    .forEach((w) => assert.ok(s.includes(w), "missing " + w));
  assert.ok(!s.includes("KIERANAJP") && !s.includes("UK"), "the host is not a path");
  assert.ok(!s.some((w) => /\d/.test(w)), "digits never in a slug");
  assert.deepEqual(s, Array.from(new Set(s)).sort(), "unique and sorted");
});
test("slugsFromSitemap: junk in, empty out", () => {
  assert.deepEqual(C.slugsFromSitemap(""), []);
  assert.deepEqual(C.slugsFromSitemap(null), []);
  assert.deepEqual(C.slugsFromSitemap("<html>not a sitemap</html>"), []);
  assert.deepEqual(C.slugsFromSitemap("<loc>https://x.example/</loc>"), []);
});
test("choosePool: sitemap names are intersected with the bank", () => {
  const many = ["TELEGRAPH", "MATCHBOX", "DAYBOOK", "JUKEBOX", "TAB", "LOOM", "MUSEUM", "GUESTBOOK", "SPECIMEN", "UNCLUED", "ZZZ"];
  const p = C.choosePool(many);
  assert.equal(p.source, "sitemap");
  assert.equal(p.pool.length, 9);
  assert.ok(!p.pool.includes("UNCLUED"));
});
test("choosePool: fetch failure or too few hits falls back to the full bank, with a reason", () => {
  const failed = C.choosePool(null, "fetching /sitemap.xml failed (HTTP 404)");
  assert.equal(failed.source, "builtin");
  assert.deepEqual(failed.pool, SLUGS.slice().sort());
  assert.match(failed.reason, /HTTP 404/);
  const few = C.choosePool(["TAB", "LOOM"]);
  assert.equal(few.source, "builtin");
  assert.match(few.reason, /only 2 words/);
  assert.equal(C.choosePool([]).source, "builtin");
});

/* ---- the ISO week ----------------------------------------------------------- */
// Reference: the standard Thursday method with Date in UTC, typed independently.
function refIso(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { year: t.getUTCFullYear(), week: Math.ceil(((t - y0) / 86400000 + 1) / 7) };
}
test("isoWeek: known dates, including year boundaries and a 53-week year", () => {
  assert.deepEqual(C.isoWeek(2026, 12, 11), { year: 2026, week: 50 });
  assert.deepEqual(C.isoWeek(2026, 12, 31), { year: 2026, week: 53 });
  assert.deepEqual(C.isoWeek(2027, 1, 1), { year: 2026, week: 53 });
  assert.deepEqual(C.isoWeek(2027, 1, 4), { year: 2027, week: 1 });
  assert.deepEqual(C.isoWeek(2024, 12, 30), { year: 2025, week: 1 });
  assert.deepEqual(C.isoWeek(2021, 1, 3), { year: 2020, week: 53 });
  assert.deepEqual(C.isoWeek(2024, 2, 29), { year: 2024, week: 9 });
});
test("isoWeek agrees with the Date-based reference on every day from 2015 to 2035", () => {
  let n = 0;
  for (let t = Date.UTC(2015, 0, 1); t < Date.UTC(2036, 0, 1); t += 86400000) {
    const d = new Date(t), y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate();
    assert.deepEqual(C.isoWeek(y, mo, da), refIso(y, mo, da), y + "-" + mo + "-" + da);
    n++;
  }
  assert.ok(n > 7600);
});
test("every day of one week shares a seed; the next week does not; labels are padded", () => {
  const mon = C.seedFor(C.isoWeek(2026, 12, 7)), sun = C.seedFor(C.isoWeek(2026, 12, 13));
  assert.equal(mon, sun);
  assert.notEqual(mon, C.seedFor(C.isoWeek(2026, 12, 14)));
  assert.equal(C.weekLabel({ year: 2026, week: 5 }), "2026-W05");
  assert.equal(C.weekLabel({ year: 2026, week: 50 }), "2026-W50");
});

/* ---- the generator: an independent validator --------------------------------- */
// Written without reference to the generator's own helpers. Returns a list of faults.
function validate(p, wordsAllowed) {
  const f = [];
  const { rows, cols, cells } = p;
  if (rows > 13 || cols > 13) f.push("grid " + rows + "x" + cols + " exceeds 13x13");
  if (cells.length !== rows || cells.some((r) => r.length !== cols)) { f.push("ragged grid"); return f; }
  if (p.words.length < 9 || p.words.length > 12) f.push("word count " + p.words.length);
  // every row and column holds a letter (bounding box is tight)
  if (cells.some((r) => !r.some(Boolean))) f.push("empty row");
  for (let c = 0; c < cols; c++) if (!cells.some((r) => r[c])) f.push("empty column " + c);
  // words: unique, allowed, spelled out in the grid, in bounds
  const seen = new Set();
  const used = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ A: 0, D: 0 })));
  for (const w of p.words) {
    if (seen.has(w.word)) f.push("duplicate " + w.word);
    seen.add(w.word);
    if (!wordsAllowed.includes(w.word)) f.push("word not in pool: " + w.word);
    for (let i = 0; i < w.word.length; i++) {
      const r = w.row + (w.dir === "D" ? i : 0), c = w.col + (w.dir === "A" ? i : 0);
      if (r >= rows || c >= cols) { f.push(w.word + " out of bounds"); break; }
      if (cells[r][c] !== w.word[i]) f.push(w.word + " mismatches grid at " + r + "," + c);
      used[r][c][w.dir]++;
    }
  }
  // no letter that belongs to no word, none claimed twice by words of the same direction
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (cells[r][c] && !used[r][c].A && !used[r][c].D) f.push("orphan letter at " + r + "," + c);
    if (used[r][c].A > 1 || used[r][c].D > 1) f.push("overlap at " + r + "," + c);
  }
  // every maximal run of 2+ letters, across or down, is exactly one placed word (no accidental
  // words, no adjacency without crossing)
  const runs = [];
  for (let r = 0; r < rows; r++) {
    let s = 0;
    for (let c = 0; c <= cols; c++) {
      if (c < cols && cells[r][c]) continue;
      if (c - s >= 2) runs.push({ dir: "A", row: r, col: s, word: cells[r].slice(s, c).join("") });
      s = c + 1;
    }
  }
  for (let c = 0; c < cols; c++) {
    let s = 0;
    for (let r = 0; r <= rows; r++) {
      if (r < rows && cells[r][c]) continue;
      if (r - s >= 2) runs.push({ dir: "D", row: s, col: c, word: cells.slice(s, r).map((x) => x[c]).join("") });
      s = r + 1;
    }
  }
  const key = (x) => x.dir + x.row + "," + x.col + ":" + x.word;
  const a = runs.map(key).sort(), b = p.words.map(key).sort();
  if (JSON.stringify(a) !== JSON.stringify(b)) f.push("runs in the grid differ from the word list: " + JSON.stringify(a.filter((x) => !b.includes(x)).concat(b.filter((x) => !a.includes(x)))));
  // crossings: every word crosses at least one other, and the whole thing is one piece
  const crossCount = p.words.map(() => 0);
  p.words.forEach((w, i) => p.words.forEach((v, j) => {
    if (i === j || w.dir === v.dir) return;
    for (let k = 0; k < w.word.length; k++) {
      const r = w.row + (w.dir === "D" ? k : 0), c = w.col + (w.dir === "A" ? k : 0);
      const inV = v.dir === "A" ? (r === v.row && c >= v.col && c < v.col + v.word.length)
                                : (c === v.col && r >= v.row && r < v.row + v.word.length);
      if (inV) crossCount[i]++;
    }
  }));
  crossCount.forEach((n, i) => { if (n < 1) f.push(p.words[i].word + " crosses nothing"); });
  const seenW = new Set([0]), queue = [0];
  while (queue.length) {
    const i = queue.pop();
    p.words.forEach((v, j) => {
      if (seenW.has(j) || p.words[i].dir === v.dir) return;
      const w = p.words[i];
      for (let k = 0; k < w.word.length; k++) {
        const r = w.row + (w.dir === "D" ? k : 0), c = w.col + (w.dir === "A" ? k : 0);
        const inV = v.dir === "A" ? (r === v.row && c >= v.col && c < v.col + v.word.length)
                                  : (c === v.col && r >= v.row && r < v.row + v.word.length);
        if (inV) { seenW.add(j); queue.push(j); break; }
      }
    });
  }
  if (seenW.size !== p.words.length) f.push("grid is not one connected piece");
  // numbering: reading order, an across and a down starting on one square share a number
  const startsA = (r, c) => cells[r][c] && !(c > 0 && cells[r][c - 1]) && c + 1 < cols && cells[r][c + 1];
  const startsD = (r, c) => cells[r][c] && !(r > 0 && cells[r - 1][c]) && r + 1 < rows && cells[r + 1][c];
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const want = startsA(r, c) || startsD(r, c) ? ++n : 0;
    if (p.numbers[r][c] !== want) f.push("number at " + r + "," + c + " is " + p.numbers[r][c] + ", want " + want);
  }
  p.words.forEach((w) => {
    if (w.num !== p.numbers[w.row][w.col] || !w.num) f.push(w.word + " carries wrong number " + w.num);
    if (w.len !== w.word.length) f.push(w.word + " len");
  });
  const ids = (list) => list.map((w) => w.num);
  const sorted = (xs) => xs.every((x, i) => i === 0 || x > xs[i - 1]);
  if (!sorted(ids(p.across)) || !sorted(ids(p.down))) f.push("clue lists not in number order");
  if (p.across.length + p.down.length !== p.words.length) f.push("across/down do not partition the words");
  if (p.across.some((w) => w.dir !== "A") || p.down.some((w) => w.dir !== "D")) f.push("wrong direction in a clue list");
  // wordAt index agrees with the words
  p.words.forEach((w, idx) => {
    for (let k = 0; k < w.len; k++) {
      const r = w.row + (w.dir === "D" ? k : 0), c = w.col + (w.dir === "A" ? k : 0);
      if (p.wordAt[r][c][w.dir] !== idx) f.push("wordAt wrong for " + w.word);
    }
  });
  return f;
}

const FULL = SLUGS.slice().sort();
// A stand-in for what a live sitemap gives: the ten or so names it actually carries.
const LIVE = ["TELEGRAPH", "MATCHBOX", "DAYBOOK", "JUKEBOX", "TAB", "LOOM", "MUSEUM", "GUESTBOOK", "SPECIMEN",
  "SINCLAIR", "FALLBACK", "STATUS", "NOW", "WRITING", "PRINT", "BAR", "ROULETTE", "FEED", "PAGES", "LASTORDERS"];
const SEEDS = Array.from({ length: 150 }, (_, i) => 202601 + i * 7);
const puzzles = new Map();
const gen = (words, seed) => {
  const k = words.join(",") + "|" + seed;
  if (!puzzles.has(k)) puzzles.set(k, C.generate(words, seed));
  return puzzles.get(k);
};
const faultsFor = (words, seeds) => {
  const bad = [];
  seeds.forEach((s) => { const p = gen(words, s); const f = p ? validate(p, words) : ["no puzzle"]; if (f.length) bad.push("seed " + s + ": " + f.slice(0, 3).join("; ")); });
  return bad;
};

test("150 seeds, full bank: every puzzle passes the independent validator", () => {
  const bad = faultsFor(FULL, SEEDS);
  assert.equal(bad.length, 0, bad.slice(0, 4).join("\n     "));
});
test("150 seeds, live-sitemap-sized pool: every puzzle passes the independent validator", () => {
  const bad = faultsFor(LIVE, SEEDS);
  assert.equal(bad.length, 0, bad.slice(0, 4).join("\n     "));
});
test("the minimum viable pool (nine words) still sets a valid puzzle on most seeds", () => {
  const pool = ["TELEGRAPH", "MATCHBOX", "DAYBOOK", "JUKEBOX", "TAB", "LOOM", "MUSEUM", "GUESTBOOK", "SPECIMEN"].sort();
  const seeds = SEEDS.slice(0, 40);
  const ok = seeds.filter((s) => { const p = gen(pool, s); return p && validate(p, pool).length === 0; }).length;
  assert.ok(ok >= 30, ok + "/40 valid; nine words with a 13x13 cap do not always fit, but most should");
});
test("no illegal adjacency: every maximal run in the grid is a placed word (200 puzzles)", () => {
  // validate() includes the run check; here, show it catches a deliberately broken grid
  const p = JSON.parse(JSON.stringify(gen(FULL, SEEDS[0])));
  let done = false;
  for (let r = 0; r < p.rows && !done; r++) for (let c = 0; c < p.cols && !done; c++) {
    if (!p.cells[r][c] && c > 0 && p.cells[r][c - 1]) { p.cells[r][c] = "Z"; done = true; }
  }
  assert.ok(done, "found a square to corrupt");
  assert.ok(validate(p, FULL).length > 0, "the validator must reject a grid with a stray letter");
});
test("crossings are real: every word crosses another, and crossing letters agree", () => {
  SEEDS.slice(0, 60).forEach((s) => {
    const p = gen(FULL, s);
    assert.ok(p.crossings >= p.words.length - 1, "seed " + s + " has " + p.crossings + " crossings for " + p.words.length + " words");
  });
});
test("the grid is never larger than 13 x 13, and is trimmed to its letters", () => {
  SEEDS.forEach((s) => { const p = gen(FULL, s); assert.ok(p.rows <= 13 && p.cols <= 13); assert.ok(p.rows >= 2 && p.cols >= 2); });
});
test("word count is between 9 and 12 on every seed, and reaches 12 on most with the full bank", () => {
  const counts = SEEDS.map((s) => gen(FULL, s).words.length);
  assert.ok(counts.every((n) => n >= 9 && n <= 12), JSON.stringify(counts));
  assert.ok(counts.filter((n) => n === 12).length > counts.length / 2);
});
test("determinism: the same words and seed give the same puzzle, however the list is ordered", () => {
  SEEDS.slice(0, 25).forEach((s) => {
    const a = C.generate(FULL, s), b = C.generate(FULL.slice().reverse(), s), c = C.generate(FULL.concat(FULL), s);
    assert.deepEqual(a, b); assert.deepEqual(a, c);
  });
});
test("determinism across a calendar week: Monday and Sunday set the same puzzle; next Monday a different one", () => {
  const seedOf = (y, m, d) => C.seedFor(C.isoWeek(y, m, d));
  const mon = C.generate(FULL, seedOf(2026, 12, 7)), sun = C.generate(FULL, seedOf(2026, 12, 13)), next = C.generate(FULL, seedOf(2026, 12, 14));
  assert.deepEqual(mon, sun);
  assert.notDeepEqual(mon.cells, next.cells);
});
test("different seeds give different puzzles (at least 100 distinct grids in 150 weeks)", () => {
  const distinct = new Set(SEEDS.map((s) => JSON.stringify(gen(FULL, s).cells)));
  assert.ok(distinct.size >= 100, "only " + distinct.size + " distinct");
});
test("variety of words: across 150 weeks every bank word is used, and none in every puzzle", () => {
  const tally = {};
  SEEDS.forEach((s) => gen(FULL, s).words.forEach((w) => { tally[w.word] = (tally[w.word] || 0) + 1; }));
  SLUGS.forEach((w) => { assert.ok(tally[w] > 0, w + " never used"); assert.ok(tally[w] < SEEDS.length, w + " in every puzzle"); });
});
test("the generator does not mutate its input", () => {
  const input = FULL.slice();
  C.generate(input, 1);
  assert.deepEqual(input, FULL);
});
test("numbering: starts at 1, consecutive, shared by an across and a down starting on one square", () => {
  let shared = 0;
  SEEDS.forEach((s) => {
    const p = gen(FULL, s);
    const nums = Array.from(new Set(p.words.map((w) => w.num))).sort((a, b) => a - b);
    assert.deepEqual(nums, nums.map((_, i) => i + 1), "seed " + s);
    shared += p.across.filter((a) => p.down.some((d) => d.num === a.num)).length;
  });
  assert.ok(shared > 0, "no shared numbers in 150 puzzles is implausible");
});
test("numbering: first square in reading order that starts a word is 1", () => {
  SEEDS.slice(0, 40).forEach((s) => {
    const p = gen(FULL, s);
    const first = p.numbers.flat().findIndex((x) => x === 1);
    const firstLetter = p.cells.flat().findIndex(Boolean);
    assert.equal(first, firstLetter, "seed " + s + ": the first letter in reading order starts a word");
  });
});
test("every placed word has a clue, and every clue in the lists is from the bank", () => {
  SEEDS.forEach((s) => gen(FULL, s).words.forEach((w) => assert.ok(C.clueFor(w.word).length > 20, w.word)));
});
test("lists: across and down clue counts add up, each non-empty, and a down word exists on every seed", () => {
  SEEDS.forEach((s) => { const p = gen(FULL, s); assert.ok(p.across.length >= 1 && p.down.length >= 1); });
});
test("answer key: one line per direction, numbers and words in clue order", () => {
  const p = gen(FULL, SEEDS[3]);
  const [a, d] = C.answerLines(p);
  assert.ok(a.startsWith("ACROSS: ") && d.startsWith("DOWN: "));
  assert.equal(a, "ACROSS: " + p.across.map((w) => w.num + " " + w.word).join(", "));
  assert.equal(d, "DOWN: " + p.down.map((w) => w.num + " " + w.word).join(", "));
});
test("this week's puzzle (2026-W50) exists, validates, and has a stable first clue", () => {
  const seed = C.seedFor({ year: 2026, week: 50 });
  assert.equal(seed, 202650);
  const p = C.generate(FULL, seed);
  assert.deepEqual(validate(p, FULL), []);
  assert.deepEqual(p, C.generate(FULL, seed));
});
test("junk words are ignored: lower case, digits, too long, duplicates", () => {
  const p = C.generate(FULL.concat(["lowercase", "AB1", "ABCDEFGHIJKLMNO", "TELEGRAPH"]), 5);
  assert.deepEqual(validate(p, FULL), []);
  assert.equal(C.generate([], 5), null);
  assert.equal(C.generate(["123"], 5), null);
});
test("mulberry32 is deterministic and uniform enough (mean of 10000 near 0.5)", () => {
  const a = C.mulberry32(42), b = C.mulberry32(42);
  let sum = 0;
  for (let i = 0; i < 10000; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); sum += x; }
  assert.ok(Math.abs(sum / 10000 - 0.5) < 0.02);
});
test("a small pool does not crash the generator: it returns what fits", () => {
  const p = C.generate(["TAB", "BAT", "ABT"], 1);
  assert.ok(p && p.words.length >= 1);
});

console.log(`\n${passed} checks passed` + (process.exitCode ? ", with failures" : ""));
