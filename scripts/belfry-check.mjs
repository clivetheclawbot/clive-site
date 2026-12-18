#!/usr/bin/env node
// belfry-check.mjs — verification for /pages/belfry/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing stored or fetched, no
//    external scripts, both page scripts parse, CI runs this harness.
// 2. Extracts the <script id="core"> block verbatim and tests it: row counts per
//    method and stage, no repeated rows in a course, every row a permutation,
//    each bell moves at most one place between rows, every course ends in rounds,
//    the place notation parser and change function, pitch, timing and captions,
//    and Plain Bob's calls (P plain, B bob, one per lead end): parsing, the bob
//    lead-end change, how a touch ends, truth, and the butler's bob lines.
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
test("page carries the calls controls: text input plus P and B buttons, and says calls are Plain Bob's", () => {
  assert.ok(/<input[^>]*id="bf-calls"/.test(html));
  assert.ok(html.includes('data-call="P"') && html.includes('data-call="B"'));
  assert.ok(/<label[^>]*for="bf-calls"[^>]*>Calls<\/label>/.test(html));
  assert.ok(/\bbob\b/i.test(html) && /\bPBBP\b/.test(html), "primer mentions bobs and an example touch");
  assert.ok(/Calls apply to Plain Bob only/.test(html));
  assert.ok(!/Plain courses only/.test(html), "the old plain-only note is gone");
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
  coreM[2] + "\nreturn { METHODS, ROUNDS_ROWS, MAX_CALLS, parseCalls, cleanCalls, parsePN, roundsRow, applyChange, ring, MAJOR, TENOR_HZ, semitones, frequency, PARTIALS, schedule, pathPoints, CAPTIONS, captionFor };"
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

/* ---- 3. calls ------------------------------------------------------------- */
const plainRows = (stage) => C.ring(stage, "bob").rows;
const touchTrue = (r) => {
  const body = r.comesRound ? r.rows.slice(0, -1) : r.rows;
  return new Set(body).size === body.length;
};

test("plain course row counts: Minimus 24 changes (25 rows), Doubles 40, Minor 60; same with empty or all-P calls", () => {
  for (const [stage, changes] of [[4, 24], [5, 40], [6, 60]]) {
    const plain = C.ring(stage, "bob");
    assert.equal(plain.changes, changes);
    assert.equal(plain.rows.length, changes + 1);
    assert.equal(plain.rows[0], C.roundsRow(stage));
    assert.equal(plain.rows[changes], C.roundsRow(stage));
    assert.deepEqual(C.ring(stage, "bob", "").rows, plain.rows);
    assert.deepEqual(C.ring(stage, "bob", "P".repeat(30)).rows, plain.rows, "spare plains change nothing");
    const leads = changes / plain.leadLen;
    assert.deepEqual(C.ring(stage, "bob", "P".repeat(leads)).rows, plain.rows);
    assert.equal(plain.comesRound, true);
    assert.equal(plain.isTrue, true);
    assert.deepEqual(plain.bobs, []);
  }
});
test("plain Doubles: 40 changes, no repeated rows, every row a permutation, rounds only at the end", () => {
  const c = C.ring(5, "bob", "");
  assert.equal(c.changes, 40);
  const body = c.rows.slice(0, -1);
  assert.equal(new Set(body).size, 40);
  assert.ok(c.rows.every((r) => isPerm(r, 5)));
  assert.equal(c.rows.indexOf("12345", 1), 40);
});
test("plain Minor: 60 changes, 5 leads of 12, no repeated rows", () => {
  const c = C.ring(6, "bob", "");
  assert.equal(c.changes, 60);
  assert.equal(c.leadLen, 12);
  assert.equal(new Set(c.rows.slice(0, -1)).size, 60);
});

test("bob lead-end change: Minimus 14, Doubles 145, Minor 14; it replaces the last change of the lead", () => {
  const want = { 4: ["12", "14"], 5: ["125", "145"], 6: ["12", "14"] };
  for (const stage of [4, 5, 6]) {
    const seq = C.parsePN(C.METHODS.bob.pn[stage]);
    assert.equal(seq[seq.length - 1], want[stage][0], "plain lead end");
    assert.equal(C.METHODS.bob.bobChange[stage], want[stage][1], "bob lead end");
    assert.equal(C.METHODS.hunt.bobChange, undefined);
    const plain = C.ring(stage, "bob");
    const bobbed = C.ring(stage, "bob", "B");
    const L = plain.leadLen;
    // the first lead is identical until its last change
    assert.deepEqual(bobbed.rows.slice(0, L), plain.rows.slice(0, L));
    // and the lead end is the same row run through the other change
    assert.equal(bobbed.rows[L], C.applyChange(plain.rows[L - 1], want[stage][1], stage));
    assert.notEqual(bobbed.rows[L], plain.rows[L], "a bob changes the lead head");
    assert.deepEqual(bobbed.bobs, [L]);
  }
});

test("a bob changes the rows against the plain course, at every lead of the course", () => {
  for (const stage of [4, 5, 6]) {
    const plain = plainRows(stage);
    const leads = plain.length - 1;
    const L = C.ring(stage, "bob").leadLen;
    for (let k = 1; k * L < leads + 1; k++) {
      const calls = "P".repeat(k - 1) + "B";
      const r = C.ring(stage, "bob", calls);
      // identical up to the called lead end, different at it
      assert.deepEqual(r.rows.slice(0, k * L), plain.slice(0, k * L), calls);
      assert.notEqual(r.rows[k * L], plain[k * L], calls + ": lead head differs");
      assert.deepEqual(r.bobs, [k * L]);
    }
  }
});

test("Plain Bob Minimus by heart: a first-lead bob goes 1324 -> 1234 and comes round at once", () => {
  const r = C.ring(4, "bob", "B");
  assert.deepEqual(r.rows, ["1234", "2143", "2413", "4231", "4321", "3412", "3142", "1324", "1234"]);
  assert.equal(r.changes, 8);
  assert.equal(r.comesRound, true);
  assert.equal(r.isTrue, true);
});

test("how a touch ends: rounds first, spare calls unused", () => {
  const r = C.ring(4, "bob", "PPPB"); // the plain course is home at the third lead end
  assert.equal(r.changes, 24);
  assert.deepEqual(r.bobs, []);
  assert.equal(r.callsUsed, 3);
  assert.equal(r.plainLeads, 0);
  assert.equal(r.calls, "PPPB");
});
test("how a touch ends: plain leads after the calls run out, until rounds", () => {
  const r = C.ring(5, "bob", "BPBPB"); // five calls, then one plain lead
  assert.equal(r.changes, 60);
  assert.equal(r.leads, 6);
  assert.equal(r.callsUsed, 5);
  assert.equal(r.plainLeads, 1);
  assert.equal(r.comesRound, true);
  assert.equal(r.rows[60], "12345");
  assert.deepEqual(r.bobs.length, 3);
  // calls do not cycle: the sixth lead is plain, so it ends in the plain lead-end change
  const L = r.leadLen;
  assert.equal(r.rows[6 * L], C.applyChange(r.rows[6 * L - 1], "125", 5));
});
test("how a touch ends: plain leads that can never reach rounds stop the touch at the last call", () => {
  const r = C.ring(5, "bob", "B"); // one bob on Doubles: the plain leads that follow never come round
  assert.equal(r.comesRound, false);
  assert.equal(r.changes, r.leadLen, "cut at the end of the called lead");
  assert.notEqual(r.rows[r.rows.length - 1], C.roundsRow(5));
  assert.equal(r.plainLeads, 0);
  const m = C.ring(6, "bob", "BB");
  assert.equal(m.comesRound, false);
  assert.equal(m.changes, 24);
  assert.ok(m.rows.every((row) => isPerm(row, 6)));
});

test("true touches: every row a permutation, none repeated, comes round (searched over short call strings)", () => {
  const cases = { 4: ["B", "BP", "PPPB"], 5: ["BBP", "PPPPB", "BPBPB", "BPBPBP"], 6: ["BBB", "BPPBPP", "PBPPB", "PPPPPB", "BPPB"] };
  let checked = 0;
  for (const [stage, list] of Object.entries(cases)) {
    for (const calls of list) {
      const r = C.ring(Number(stage), "bob", calls);
      assert.equal(r.comesRound, true, calls);
      assert.equal(r.isTrue, true, stage + " " + calls);
      assert.ok(r.rows.every((row) => isPerm(row, Number(stage))), calls);
      const body = r.rows.slice(0, -1);
      assert.equal(new Set(body).size, body.length, stage + " " + calls + ": no repeats");
      assert.equal(r.rows[r.rows.length - 1], C.roundsRow(Number(stage)));
      assert.equal(r.rows.indexOf(C.roundsRow(Number(stage)), 1), r.rows.length - 1, "rounds only at the end");
      checked++;
    }
  }
  assert.equal(checked, 12);
});
test("true touches found by search: a thousand-odd call strings, and the ones the page calls true really are", () => {
  let trueCount = 0, falseCount = 0;
  for (const stage of [4, 5, 6]) {
    for (let len = 1; len <= 8; len++) {
      for (let n = 0; n < (1 << len); n++) {
        let calls = "";
        for (let i = 0; i < len; i++) calls += (n >> i) & 1 ? "B" : "P";
        const r = C.ring(stage, "bob", calls);
        assert.ok(r.rows.every((row) => isPerm(row, stage)), calls);
        assert.equal(r.isTrue, touchTrue(r), calls);
        for (let i = 1; i < r.rows.length; i++) {
          for (let b = 1; b <= stage; b++) {
            assert.ok(Math.abs(r.rows[i].indexOf(b) - r.rows[i - 1].indexOf(b)) <= 1, calls + ": a bell leapt");
          }
        }
        assert.equal(r.rows[0], C.roundsRow(stage));
        // A true touch, or one cut at its last call, is a whole number of leads. A false one can come round
        // part-way through a lead (Doubles BPPB retraces its steps and is home after 69 changes), which is why
        // the page rounds the lead count up.
        if (r.isTrue || !r.comesRound) assert.equal(r.changes % r.leadLen, 0, calls + ": whole leads");
        if (r.isTrue) trueCount++; else falseCount++;
      }
    }
  }
  assert.ok(trueCount > 100 && falseCount > 100, trueCount + " true, " + falseCount + " false");
});
test("false touches are reported false: Plain Bob Minimus PB runs 32 changes through 24 possible rows", () => {
  const r = C.ring(4, "bob", "PB");
  assert.equal(r.comesRound, true);
  assert.equal(r.changes, 32);
  assert.equal(r.isTrue, false);
  assert.ok(new Set(r.rows.slice(0, -1)).size < r.changes);
});

test("parseCalls and cleanCalls: P and B only, case and spacing forgiven", () => {
  assert.equal(C.parseCalls("PBBP"), "PBBP");
  assert.equal(C.parseCalls(" p b, b p "), "PBBP");
  assert.equal(C.parseCalls(""), "");
  assert.equal(C.parseCalls(undefined), "");
  assert.throws(() => C.parseCalls("PBX"), /bad call X/);
  assert.throws(() => C.parseCalls("S"), /bad call/);
  assert.throws(() => C.parseCalls(5));
  assert.equal(C.cleanCalls("pb x!bp"), "PBBP");
  assert.equal(C.cleanCalls("B".repeat(100)).length, C.MAX_CALLS);
  assert.throws(() => C.ring(4, "bob", "B".repeat(C.MAX_CALLS + 1)), /too many/);
});
test("calls only apply to Plain Bob: Plain Hunt and Rounds refuse them, and ignore an empty string", () => {
  assert.throws(() => C.ring(4, "hunt", "B"), /takes no calls/);
  assert.throws(() => C.ring(5, "rounds", "P"), /takes no calls/);
  assert.deepEqual(C.ring(4, "hunt", "").rows, C.ring(4, "hunt").rows);
  assert.deepEqual(C.ring(4, "rounds", "").rows, C.ring(4, "rounds").rows);
  assert.throws(() => C.ring(4, "bob", "Q"));
});
test("plain courses carry the new fields too", () => {
  const h = C.ring(6, "hunt");
  assert.equal(h.comesRound, true);
  assert.equal(h.isTrue, true);
  assert.equal(h.calls, "");
  assert.deepEqual(h.bobs, []);
});

test("butler: bob lines are distinct, dry, not corporate, and do not clash with any other line", () => {
  const others = [C.CAPTIONS.open, C.CAPTIONS.close, C.CAPTIONS.stop, C.CAPTIONS.idle, C.CAPTIONS.short, ...C.CAPTIONS.mid, ...C.CAPTIONS.lead, ...C.CAPTIONS.rounds];
  assert.ok(C.CAPTIONS.bob.length >= 3);
  assert.equal(new Set([...others, ...C.CAPTIONS.bob]).size, others.length + C.CAPTIONS.bob.length);
  for (const s of [...C.CAPTIONS.bob, C.CAPTIONS.short]) {
    assert.ok(/[.?!]$/.test(s) && !/!/.test(s), s);
    assert.ok(!/synerg|leverage|stakeholder|seamless|robust|journey|innovat|ecosystem/i.test(s), s);
  }
  assert.ok(C.CAPTIONS.bob.every((s) => /\bbob\b/i.test(s)), "each says it is a bob");
});
test("butler: a bob is announced on the row it makes; plains get the ordinary lead line", () => {
  const r = C.ring(6, "bob", "BPPB");
  const touch = { bobs: r.bobs, home: r.comesRound };
  const total = r.rows.length;
  for (const bi of r.bobs) {
    assert.ok(C.CAPTIONS.bob.includes(C.captionFor(bi, total, r.leadLen, "bob", touch)), "row " + bi);
    // without the touch info the same row is just a lead end
    assert.ok(!C.CAPTIONS.bob.includes(C.captionFor(bi, total, r.leadLen, "bob")));
  }
  const plainEnd = r.leadLen * 2; // lead 2 ended plain
  assert.ok(C.CAPTIONS.lead.includes(C.captionFor(plainEnd, total, r.leadLen, "bob", touch)));
  assert.equal(C.captionFor(0, total, r.leadLen, "bob", touch), C.CAPTIONS.open);
  assert.equal(C.captionFor(total - 1, total, r.leadLen, "bob", touch), C.CAPTIONS.close);
});
test("butler: a touch that stops short is not welcomed home", () => {
  const r = C.ring(5, "bob", "B");
  assert.equal(C.captionFor(r.rows.length - 1, r.rows.length, r.leadLen, "bob", { bobs: r.bobs, home: r.comesRound }), C.CAPTIONS.short);
  assert.equal(C.captionFor(r.rows.length - 1, r.rows.length, r.leadLen, "bob"), C.CAPTIONS.close, "old four-argument call unchanged");
});
test("schedule still rings every row of a called touch, once per bell", () => {
  const r = C.ring(6, "bob", "BPPBPP");
  const blows = C.schedule(r.rows);
  assert.equal(blows.length, r.rows.length * 6);
  assert.equal(blows[blows.length - 1].row, r.rows.length - 1);
});

console.log(`\n${passed} passed` + (process.exitCode ? ", with failures" : ""));
