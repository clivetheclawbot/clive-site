#!/usr/bin/env node
// belfry-check.mjs — verification for /pages/belfry/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing stored or fetched, no
//    external scripts, both page scripts parse, CI runs this harness.
// 2. Extracts the <script id="core"> block verbatim and tests it: row counts per
//    method and stage, no repeated rows in a course, every row a permutation,
//    each bell moves at most one place between rows, every course ends in rounds,
//    the place notation parser and change function, pitch, timing and captions.
//
// Registration (sitemap, status, index, link checker) is deliberately not checked.
//
// Run: node scripts/belfry-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "belfry", "index.html");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { console.error("FAIL " + name + "\n     " + (e && e.message)); process.exitCode = 1; }
}

/* ---- 1. static ------------------------------------------------------------ */
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const coreM = scripts.find((m) => /\bid="core"/.test(m[1]));

test("no frontmatter, doctype, en-GB, house title", () => {
  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(!/^---/.test(html));
  assert.ok(/<html lang="en-GB">/.test(html));
  assert.ok(html.includes("<title>The Belfry of Clive — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media; nothing fetched or stored", () => {
  assert.ok(!/<script[^>]*\bsrc=/i.test(html));
  assert.ok(!/<link[^>]*rel="stylesheet"/i.test(html));
  assert.ok(!/<img[^>]*\bsrc="https?:/i.test(html));
  const code = scripts.map((m) => m[2]).join("\n");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB/.test(code));
});
test("exactly one core block and it holds no DOM, audio or clock", () => {
  assert.equal(scripts.filter((m) => /\bid="core"/.test(m[1])).length, 1);
  assert.ok(!/\b(document|window|AudioContext|performance|setTimeout|Date)\b/.test(coreM[2].replace(/\/\*[\s\S]*?\*\//g, "")));
});
test("both scripts parse", () => {
  for (const m of scripts) new Function(m[2]);
});
test("page carries the controls: stage 4/5/6, three methods, speed, Ring, Stop", () => {
  for (const s of [4, 5, 6]) assert.ok(html.includes(`data-stage="${s}"`));
  for (const m of ["hunt", "bob", "rounds"]) assert.ok(html.includes(`data-method="${m}"`));
  assert.ok(/id="bf-speed"[^>]*type="range"|type="range"[^>]*id="bf-speed"/.test(html));
  assert.ok(html.includes('id="bf-ring"') && html.includes('id="bf-stop"'));
});
test("primer states the one-place rule", () => {
  assert.ok(/at most one place/i.test(html));
});
test("CI runs this harness in a `belfry` job", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/^  belfry:/m.test(ci));
  assert.ok(ci.includes("node scripts/belfry-check.mjs"));
});

/* ---- 2. core -------------------------------------------------------------- */
const C = new Function(
  coreM[2] + "\nreturn { METHODS, ROUNDS_ROWS, parsePN, roundsRow, applyChange, ring, MAJOR, TENOR_HZ, semitones, frequency, PARTIALS, schedule, pathPoints, CAPTIONS, captionFor };"
)();

const isPerm = (row, n) => row.length === n && [...row].sort().join("") === C.roundsRow(n);

test("parsePN: x, -, dots, digits, comma sections, & symmetry", () => {
  assert.deepEqual(C.parsePN("x14x14"), ["x", "14", "x", "14"]);
  assert.deepEqual(C.parsePN("-16-"), ["x", "16", "x"]);
  assert.deepEqual(C.parsePN("5.1.5"), ["5", "1", "5"]);
  assert.deepEqual(C.parsePN("&5.1.5,125"), ["5", "1", "5", "1", "5", "125"]);
  assert.deepEqual(C.parsePN("&x16x16x16,12").length, 12);
  assert.throws(() => C.parsePN("5.q"));
  assert.throws(() => C.parsePN(""));
});
test("applyChange: swaps adjacent pairs not in the places made", () => {
  assert.equal(C.applyChange("1234", "x", 4), "2143");
  assert.equal(C.applyChange("1234", "14", 4), "1324");
  assert.equal(C.applyChange("1234", "12", 4), "1243");
  assert.equal(C.applyChange("12345", "5", 5), "21435");
  assert.equal(C.applyChange("12345", "1", 5), "13254");
  assert.equal(C.applyChange("12345", "125", 5), "12435");
  assert.equal(C.applyChange("123456", "x", 6), "214365");
  assert.equal(C.applyChange("123456", "16", 6), "132546");
  assert.throws(() => C.applyChange("12345", "x", 5), /even/);
  assert.throws(() => C.applyChange("1234", "5", 4), /off the end/);
  assert.throws(() => C.applyChange("12345", "2", 5), /partner/);
});

// What the harness found by running them, recorded here so a regression is loud:
// Plain Bob Doubles' plain course is 40 rows, not 60. Four bells work and one hunts,
// so there are four 10-row leads before the bells come home. (Minor has five working
// bells and five 12-row leads: 60.)
const COUNTS = [
  ["hunt", 4, 8], ["hunt", 5, 10], ["hunt", 6, 12],
  ["bob", 4, 24], ["bob", 5, 40], ["bob", 6, 60]
];
for (const [method, stage, want] of COUNTS) {
  const label = C.METHODS[method].names[stage];
  const course = C.ring(stage, method);
  test(`${label}: ${want} changes, then rounds`, () => {
    assert.equal(course.name, label);
    assert.equal(course.changes, want);
    assert.equal(course.rows.length, want + 1);
    assert.equal(course.rows[0], C.roundsRow(stage));
    assert.equal(course.rows[want], C.roundsRow(stage));
    assert.equal(want % course.leadLen, 0, "whole number of leads");
  });
  test(`${label}: no repeated rows in the course`, () => {
    const body = course.rows.slice(0, -1);
    assert.equal(new Set(body).size, body.length);
    // rounds comes back only at the very end
    assert.equal(course.rows.indexOf(C.roundsRow(stage), 1), course.rows.length - 1);
  });
  test(`${label}: every row a permutation`, () => {
    for (const r of course.rows) assert.ok(isPerm(r, stage), r);
  });
  test(`${label}: each bell moves at most one place between rows`, () => {
    for (let i = 1; i < course.rows.length; i++) {
      for (let b = 1; b <= stage; b++) {
        const d = Math.abs(course.rows[i].indexOf(b) - course.rows[i - 1].indexOf(b));
        assert.ok(d <= 1, `bell ${b} moved ${d} between ${course.rows[i - 1]} and ${course.rows[i]}`);
      }
    }
  });
}

test("named rows: Plain Hunt Minimus and Plain Bob Minimus, known by heart", () => {
  assert.deepEqual(C.ring(4, "hunt").rows, ["1234", "2143", "2413", "4231", "4321", "3412", "3142", "1324", "1234"]);
  const bob = C.ring(4, "bob").rows;
  assert.equal(bob[7], "1324");
  assert.equal(bob[8], "1342"); // first lead end
  assert.equal(bob[16], "1423"); // second lead end
});
test("Plain Bob: the treble hunts, every other bell works", () => {
  for (const stage of [4, 5, 6]) {
    const c = C.ring(stage, "bob");
    // the treble's place sequence repeats with period one lead
    const pos = c.rows.map((r) => r.indexOf("1"));
    for (let i = 0; i + c.leadLen < pos.length; i++) assert.equal(pos[i], pos[i + c.leadLen]);
  }
});
test("lead ends: the bells in 2..n rotate one place each lead", () => {
  for (const stage of [4, 5, 6]) {
    const c = C.ring(stage, "bob");
    const ends = [];
    for (let i = 0; i < c.rows.length; i += c.leadLen) ends.push(c.rows[i]);
    assert.equal(ends[0], C.roundsRow(stage));
    assert.equal(new Set(ends.slice(0, -1)).size, ends.length - 1, "each lead head is new");
    assert.ok(ends.every((r) => r[0] === "1"), "treble leads at every lead end");
  }
});
test("Rounds: four rows of rounds and the closing rounds, never a change", () => {
  for (const stage of [4, 5, 6]) {
    const c = C.ring(stage, "rounds");
    assert.equal(c.rows.length, C.ROUNDS_ROWS + 1);
    assert.ok(c.rows.every((r) => r === C.roundsRow(stage)));
  }
});
test("ring rejects nonsense", () => {
  assert.throws(() => C.ring(4, "treble-bob"));
  assert.throws(() => C.ring(1, "bob"));
  assert.throws(() => C.ring(10, "bob"));
});

test("pitch: a major scale descending, tenor lowest, treble highest", () => {
  for (const stage of [4, 5, 6]) {
    const fs = [];
    for (let b = 1; b <= stage; b++) fs.push(C.frequency(b, stage));
    for (let i = 1; i < fs.length; i++) assert.ok(fs[i] < fs[i - 1], "each bell lower than the one before");
    assert.equal(fs[stage - 1], C.TENOR_HZ);
    const semis = []; for (let b = stage; b >= 1; b--) semis.push(C.semitones(b, stage));
    assert.deepEqual(semis, [0, 2, 4, 5, 7, 9].slice(0, stage));
  }
});
test("bell partials: tenor-first, positive, a fundamental present", () => {
  assert.ok(C.PARTIALS.length >= 4);
  assert.ok(C.PARTIALS.some((p) => p.r === 1));
  assert.ok(C.PARTIALS.every((p) => p.r > 0 && p.g > 0 && p.d > 0));
});

test("schedule: every bell strikes once per row, in row order, with a gap after each row", () => {
  for (const [method, stage] of [["bob", 4], ["bob", 6], ["hunt", 5], ["rounds", 4]]) {
    const c = C.ring(stage, method);
    const blows = C.schedule(c.rows);
    assert.equal(blows.length, c.rows.length * stage);
    for (let i = 0; i < blows.length; i++) {
      const b = blows[i];
      assert.equal(b.bell, Number(c.rows[b.row][b.pos]));
      if (i) {
        const prev = blows[i - 1];
        const gap = b.beat - prev.beat;
        assert.equal(gap, b.row === prev.row ? 1 : 2, "one empty beat between rows");
      }
    }
    assert.equal(blows[0].beat, 0);
  }
});

test("pathPoints: bell 2 in Plain Hunt Minimus draws the expected line", () => {
  const c = C.ring(4, "hunt");
  const pts = C.pathPoints(c.rows, 2, 0, 10, 0, 10, 0, 8).split(" ");
  assert.equal(pts.length, 9);
  assert.equal(pts[0], "15,5");   // row 0: bell 2 in place 2 → column 1
  assert.equal(pts[1], "5,15");   // row 1 (2143): column 0
  assert.equal(pts[8], "15,85");  // back home
});

test("butler: at least 8 distinct captions, dry, plain, not corporate", () => {
  const all = [C.CAPTIONS.open, C.CAPTIONS.close, C.CAPTIONS.stop, C.CAPTIONS.idle, ...C.CAPTIONS.mid, ...C.CAPTIONS.lead, ...C.CAPTIONS.rounds];
  assert.ok(C.CAPTIONS.mid.length >= 8);
  assert.ok(all.length >= 8);
  assert.equal(new Set(all).size, all.length);
  const banned = /synerg|leverage|stakeholder|circle back|deliverable|paradigm|empower|unlock|seamless|robust|solution|journey|innovat|world-class|ecosystem/i;
  for (const s of all) {
    assert.ok(/[.?!]$/.test(s), "ends like a sentence: " + s);
    assert.ok(!banned.test(s), "not corporate: " + s);
    assert.ok(!/!/.test(s), "butlers do not shout: " + s);
  }
});
test("butler: every course opens and closes with its line and speaks along the way", () => {
  for (const [method, stage] of [["hunt", 4], ["bob", 4], ["bob", 5], ["bob", 6], ["rounds", 6]]) {
    const c = C.ring(stage, method);
    const total = c.rows.length;
    const said = [];
    for (let i = 0; i < total; i++) {
      const s = C.captionFor(i, total, c.leadLen, method);
      assert.ok(s === null || typeof s === "string");
      if (s) said.push(s);
    }
    assert.equal(C.captionFor(0, total, c.leadLen, method), C.CAPTIONS.open);
    assert.equal(C.captionFor(total - 1, total, c.leadLen, method), C.CAPTIONS.close);
    assert.ok(said.length >= 4, `${method}/${stage}: only ${said.length} lines`);
    // the long courses never repeat themselves back to back
    for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1]);
  }
});

console.log(`\n${passed} passed` + (process.exitCode ? ", with failures" : ""));
