#!/usr/bin/env node
// telegraph-harness.mjs — verification for /pages/telegraph/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing fetched, nothing
//    stored, no speech synthesis, the primer's honest claims and the
//    Wikipedia link are present, the page script parses, and the page is
//    registered everywhere a page must be (sitemap, link checker, index,
//    status page).
// 2. Loads the page's CORE block (between the CORE:start / CORE:end markers)
//    verbatim into a sandbox and tests it: the Morse table against an
//    independently typed copy, PARIS = 50 units, the spacing rules, Farnsworth
//    arithmetic, the grader, the callsign hash and the telegram bank.
//
// Run: node .github/scripts/telegraph-harness.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "telegraph", "index.html");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { console.error("FAIL " + name + "\n     " + (e && e.message)); process.exitCode = 1; }
}
const near = (actual, expected, tol, what) =>
  assert.ok(Math.abs(actual - expected) <= tol, what + ": got " + actual + ", expected " + expected + " ± " + tol);

/* ---- 1. static ------------------------------------------------------------ */
test("no frontmatter, doctype, en-GB, house title", () => {
  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(!/^---/.test(html));
  assert.ok(/<html lang="en-GB">/.test(html));
  assert.ok(html.includes("<title>The Telegraph Office of Clive — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts or styles, no network, no speech synthesis", () => {
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/<link[^>]+rel="stylesheet"/i.test(html));
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|importScripts|EventSource/.test(html));
  assert.ok(!/speechSynthesis|SpeechSynthesisUtterance/.test(html));
  assert.ok(!/<audio|new Audio\(|<img|<iframe/i.test(html), "WebAudio only: no media files or embeds");
});
test("nothing is stored: no storage, cookies or IndexedDB in the code", () => {
  assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|caches\./.test(html));
});
test("the page says plainly that nothing is stored or sent", () => {
  assert.ok(html.includes("<strong>Nothing is stored or sent anywhere.</strong>"));
});
test("honest primer: Wikipedia link, Morse and Vail, 1830s and 1840s, International not American, 1865, ITU", () => {
  assert.ok(html.includes('<a href="https://en.wikipedia.org/wiki/Morse_code">'));
  assert.ok(/Samuel Morse and Alfred Vail/.test(html));
  assert.ok(/1830s and 1840s/.test(html));
  assert.ok(/<em>International<\/em> Morse/.test(html) && /1865/.test(html) && /ITU/.test(html));
  assert.ok(/not the American variant/.test(html));
});
test("the reference chart is hidden by default behind a button, and is built only on demand", () => {
  assert.ok(/<div id="chart" hidden><\/div>/.test(html));
  assert.ok(/id="chartbtn"[^>]*aria-expanded="false"/.test(html));
});
test("controls: WPM 5-25, pitch slider, Farnsworth option", () => {
  assert.ok(/id="wpm" type="range" min="5" max="25"/.test(html));
  assert.ok(/id="tone" type="range"[^>]*value="600"/.test(html));
  assert.ok(/id="fw" type="checkbox"/.test(html));
});
test("the whole page script parses", () => {
  const src = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(src, "no inline script");
  new Function(src[1]); // throws on a syntax error; does not run it
});
test("registered: sitemap, link checker, pages index, status page (ROUTES and table)", () => {
  assert.ok(read("sitemap.xml").includes("<loc>{{ site.url }}/pages/telegraph/</loc>"));
  assert.ok(/^\/pages\/telegraph\/$/m.test(read(".github", "scripts", "check-links.sh")));
  assert.ok(read("pages", "index.html").includes('<a href="telegraph/">'));
  const status = read("pages", "status", "index.html");
  assert.ok(/ROUTES = \[[\s\S]*?"\/pages\/telegraph\/"[\s\S]*?\];/.test(status), "status ROUTES");
  assert.ok(status.includes('<tr data-path="/pages/telegraph/">'), "status route table");
});
test("CI has a telegraph job that runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/^  telegraph:/m.test(ci));
  assert.ok(ci.includes("node .github/scripts/telegraph-harness.mjs"));
});
test("the banned-name lint (model-references job) is not tripped by this page or harness", () => {
  const banned = new RegExp("glm-5[.]" + "2", "i");
  assert.ok(!banned.test(html));
  assert.ok(!banned.test(read(".github", "scripts", "telegraph-harness.mjs")));
});

/* ---- 2. load CORE --------------------------------------------------------- */
const m = html.match(/\/\* CORE:start[^*]*\*\/([\s\S]*?)\/\* CORE:end \*\//);
if (!m) { console.error("FAIL could not find the CORE block"); process.exit(1); }
const C = new Function(
  m[1] + `
  return { MORSE, LETTERS, DIGITS, PUNCT, TELEGRAMS, normalise, unsupported, encode, timing, schedule, durationMs,
    grade, remark, callsign, hashName, pickTelegram, clampWpm };`
)();

const sum = (s) => s.reduce((n, x) => n + x.ms, 0);
const ons = (s) => s.filter((x) => x.on).map((x) => x.ms);
const offs = (s) => s.filter((x) => !x.on).map((x) => x.ms);

/* ---- the code ------------------------------------------------------------- */
// Typed out independently of the page: the International Morse letters, in order.
const LETTERS_EXPECTED = [".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--",
  "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--.."];
test("the alphabet matches International Morse, letter by letter", () => {
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((ch, i) => assert.equal(C.MORSE[ch], LETTERS_EXPECTED[i], ch));
});
test("digits: five symbols each, dots first up to 5, then dashes (the 1-5 / 6-0 pattern)", () => {
  for (let n = 1; n <= 5; n++) assert.equal(C.MORSE[String(n)], ".".repeat(n) + "-".repeat(5 - n), String(n));
  for (let n = 6; n <= 9; n++) assert.equal(C.MORSE[String(n)], "-".repeat(n - 5) + ".".repeat(10 - n), String(n));
  assert.equal(C.MORSE["0"], "-----");
});
test("known punctuation", () => {
  assert.equal(C.MORSE["."], ".-.-.-");
  assert.equal(C.MORSE[","], "--..--");
  assert.equal(C.MORSE["?"], "..--..");
  assert.equal(C.MORSE["'"], ".----.");
  assert.equal(C.MORSE["/"], "-..-.");
  assert.equal(C.MORSE["@"], ".--.-.");
});
test("no two symbols share a code, and every code is only dots and dashes", () => {
  const codes = Object.values(C.MORSE);
  assert.equal(new Set(codes).size, codes.length);
  codes.forEach((c) => assert.ok(/^[.-]{1,6}$/.test(c), c));
});
test("the chart lists exactly the symbols that can be sent", () => {
  const listed = (C.LETTERS + C.DIGITS + C.PUNCT).split("").sort().join("");
  assert.equal(listed, Object.keys(C.MORSE).sort().join(""));
});
test("SOS, PARIS and a sentence encode as expected", () => {
  assert.equal(C.encode("SOS"), "... --- ...");
  assert.equal(C.encode("PARIS"), ".--. .- .-. .. ...");
  assert.equal(C.encode("sos"), "... --- ...", "case-insensitive");
  assert.equal(C.encode("HI MUM"), ".... .. / -- ..- --");
  assert.equal(C.encode("  HI   MUM \n"), ".... .. / -- ..- --", "white space collapses");
  assert.equal(C.encode(""), "");
  assert.equal(C.encode("   "), "");
});
test("unsendable characters are skipped and reported; accents and curly quotes are folded", () => {
  assert.equal(C.encode("A#B"), ".- -...");
  assert.equal(C.encode("A # B"), ".- / -...", "a stripped character does not leave a double gap");
  assert.deepEqual(C.unsupported("A#B~#"), ["#", "~"]);
  assert.equal(C.encode("café"), C.encode("CAFE"));
  assert.equal(C.encode("it\u2019s"), C.encode("IT'S"));
  assert.equal(C.normalise("  Tea\tstop  "), "TEA STOP");
});

/* ---- timing --------------------------------------------------------------- */
test("a unit is 1200 / WPM ms, and wpm is clamped", () => {
  assert.equal(C.timing(12).unit, 100);
  assert.equal(C.timing(20).unit, 60);
  assert.equal(C.clampWpm(1), 5);
  assert.equal(C.clampWpm(500), 40);
  assert.equal(C.clampWpm("junk"), 15);
});
test("dot = 1 unit, dash = 3, element gap = 1, letter gap = 3, word gap = 7", () => {
  assert.deepEqual(C.schedule("A", 12), [{ on: true, ms: 100 }, { on: false, ms: 100 }, { on: true, ms: 300 }]);
  assert.deepEqual(C.schedule("EE", 12), [{ on: true, ms: 100 }, { on: false, ms: 300 }, { on: true, ms: 100 }]);
  assert.deepEqual(C.schedule("E E", 12), [{ on: true, ms: 100 }, { on: false, ms: 700 }, { on: true, ms: 100 }]);
});
test("PARIS is 43 units on its own and exactly 50 units with the word gap that follows it", () => {
  const unit = 1200 / 15;
  near(sum(C.schedule("PARIS", 15)), 43 * unit, 1e-6, "PARIS alone");
  near(sum(C.schedule("PARIS PARIS", 15)) - sum(C.schedule("PARIS", 15)), 50 * unit, 1e-6, "one more PARIS");
  near(sum(C.schedule("PARIS PARIS PARIS", 15)) - sum(C.schedule("PARIS PARIS", 15)), 50 * unit, 1e-6, "and another");
});
test("at 12 WPM the word PARIS repeated for a minute is 12 words", () => {
  const words = Array(13).fill("PARIS").join(" ");           // 13 words = 12 whole periods + the last word itself
  near(sum(C.schedule(words, 12)), 12 * 60000 / 12 + 43 * 100, 1e-6, "12 periods of 5 s plus a final PARIS");
});
test("schedules start and end on a tone and strictly alternate on/off", () => {
  ["SOS", "HELLO WORLD 123", "A B C", "X"].forEach((t) => {
    const s = C.schedule(t, 18);
    assert.ok(s.length > 0 && s[0].on && s[s.length - 1].on, t);
    s.forEach((seg, i) => assert.equal(seg.on, i % 2 === 0, t + " @" + i));
  });
  assert.deepEqual(C.schedule("", 18), []);
  assert.deepEqual(C.schedule("#~", 18), []);
});
test("only three tone lengths and, standard timing, only three gap lengths ever occur", () => {
  const s = C.schedule("THE QUICK BROWN FOX 0123456789", 10);
  assert.deepEqual([...new Set(ons(s))].sort((a, b) => a - b), [120, 360]);
  assert.deepEqual([...new Set(offs(s))].sort((a, b) => a - b), [120, 360, 840]);
});
test("tone count equals the number of dots and dashes in the encoding", () => {
  const t = "THE QUICK BROWN FOX 0123456789.";
  assert.equal(ons(C.schedule(t, 14)).length, C.encode(t).replace(/[^.-]/g, "").length);
});
test("Farnsworth keeps the characters at full speed", () => {
  const std = C.schedule("PARIS PARIS", 20), fw = C.schedule("PARIS PARIS", 20, 8);
  assert.deepEqual(ons(fw), ons(std));
  const unit = 60;
  offs(fw).forEach((g) => assert.ok(g === unit || g > 3 * unit, "element gap stays 1 unit; letter and word gaps only grow: " + g));
  assert.equal(offs(fw).filter((g) => g === unit).length, offs(std).filter((g) => g === unit).length);
});
test("Farnsworth hits the requested overall speed: one PARIS every 60/s seconds", () => {
  for (const [c, s] of [[20, 5], [20, 8], [18, 10], [25, 12], [15, 14]]) {
    const period = sum(C.schedule("PARIS PARIS", c, s)) - sum(C.schedule("PARIS", c, s));
    near(period, 60000 / s, 1e-6, c + "/" + s);
  }
});
test("Farnsworth stretches letter and word gaps in the 3:7 ratio", () => {
  const t = C.timing(20, 8);
  assert.ok(t.farnsworth && t.effective === 8 && t.charWpm === 20);
  near(t.word / t.letter, 7 / 3, 1e-9, "word:letter");
  assert.ok(t.letter > 3 * t.unit);
});
test("Farnsworth is a no-op when off, zero, or not below the character speed", () => {
  const std = C.schedule("SOS TEA", 15);
  for (const fw of [undefined, null, 0, false, NaN, 15, 20, 99]) assert.deepEqual(C.schedule("SOS TEA", 15, fw), std, String(fw));
  assert.equal(C.timing(15, 15).farnsworth, false);
});

/* ---- grading -------------------------------------------------------------- */
test("an exact copy is 100% and exact", () => {
  const g = C.grade("TEA STOP KETTLE IS ON STOP", "tea stop kettle is on stop");
  assert.equal(g.correct, 21);
  assert.equal(g.total, 21);
  assert.equal(g.accuracy, 1);
  assert.ok(g.exact);
  assert.ok(g.cells.every((c) => c.status === "ok"));
});
test("a wrong letter is marked in place and nothing else moves", () => {
  const g = C.grade("TEA STOP", "TEX STOP");
  assert.equal(g.wrong, 1);
  assert.equal(g.correct, 6);
  assert.ok(!g.exact);
  const bad = g.cells.filter((c) => c.status === "wrong");
  assert.deepEqual(bad, [{ sent: "A", typed: "X", status: "wrong" }]);
});
test("a missed letter does not throw off everything after it", () => {
  const g = C.grade("TEA STOP", "TEA STP");
  assert.equal(g.missed, 1);
  assert.equal(g.wrong, 0);
  assert.equal(g.correct, 6);
  assert.deepEqual(g.cells.filter((c) => c.status === "missed"), [{ sent: "O", typed: null, status: "missed" }]);
});
test("an extra letter is flagged and not scored against the total", () => {
  const g = C.grade("TEA", "TEAS");
  assert.equal(g.extra, 1);
  assert.equal(g.correct, 3);
  assert.equal(g.total, 3);
  assert.ok(!g.exact);
  assert.deepEqual(g.cells[g.cells.length - 1], { sent: null, typed: "S", status: "extra" });
});
test("a missing word gap is shown as missed but is not scored as a letter", () => {
  const g = C.grade("TEA STOP", "TEASTOP");
  assert.equal(g.total, 7);
  assert.equal(g.correct, 7);
  assert.ok(!g.exact);
  assert.deepEqual(g.cells.filter((c) => c.status === "missed"), [{ sent: " ", typed: null, status: "missed" }]);
});
test("a space is never graded as a wrong letter", () => {
  const g = C.grade("AB", "A B");
  assert.equal(g.wrong, 0);
  assert.equal(g.extra, 1);
});
test("an empty copy scores zero, every letter missed, and the blank form gets its own remark", () => {
  const g = C.grade("SOS", "");
  assert.equal(g.correct, 0);
  assert.equal(g.missed, 3);
  assert.equal(g.accuracy, 0);
  assert.ok(/blank/i.test(C.remark(g)));
});
test("total garbage does not crash and counts every letter wrong or missed", () => {
  const g = C.grade("TEA STOP", "ZZZZZZZZZZZZ");
  assert.equal(g.correct, 0);
  assert.equal(g.total, 7);
  assert.ok(g.wrong + g.missed === 7);
});
test("scoring identity: ok + wrong + missed = total, for assorted copies", () => {
  const sent = "PLEASE ADVISE: WHO ATE THE LAST BISCUIT?";
  for (const typed of ["", sent, "PLEASE ADVISE WHO ATE THE LAST BISCUIT", "PLAZE ADVISE: WO ATE LAST BISCUITS?", "xyz", "THE LAST"]) {
    const g = C.grade(sent, typed);
    assert.equal(g.correct + g.wrong + g.missed, g.total, typed);
    assert.equal(g.total, sent.replace(/ /g, "").length);
    assert.ok(g.accuracy >= 0 && g.accuracy <= 1);
    // the sent line is recoverable from the cells, and so is the typed one
    assert.equal(g.cells.filter((c) => c.sent !== null).map((c) => c.sent).join(""), g.sent, typed);
    assert.equal(g.cells.filter((c) => c.typed !== null).map((c) => c.typed).join(""), g.typed, typed);
  }
});
test("remarks scale with accuracy", () => {
  const r = (typed) => C.remark(C.grade("TEA STOP KETTLE IS ON STOP", typed));
  assert.ok(/Perfect/.test(r("TEA STOP KETTLE IS ON STOP")));
  assert.notEqual(r("TEA STOP KETTLE IS ON STOP"), r("TEA STOP KETTLE IS ON STOX"));
  assert.notEqual(r("TEA STOP KETTLE IS ON STOP"), r("QQQ"));
});

/* ---- callsign ------------------------------------------------------------- */
test("callsign: five characters, letter-digit-letter-letter-letter, all sendable", () => {
  for (const n of ["Clive", "Ada Lovelace", "Kieran", "x", "Samuel Morse", "Alfred Vail", "李雷", "Zoë O'Neil-Smith"]) {
    const cs = C.callsign(n);
    assert.ok(/^[A-Z]\d[A-Z]{3}$/.test(cs), n + " -> " + cs);
    assert.equal(C.encode(cs).replace(/[^.-]/g, "").length > 0, true);
    assert.equal(C.normalise(cs), cs);
  }
});
test("callsign: deterministic, and case, spacing and accents in the name are ignored", () => {
  const a = C.callsign("Ada Lovelace");
  assert.equal(C.callsign("Ada Lovelace"), a);
  assert.equal(C.callsign("ada lovelace"), a);
  assert.equal(C.callsign("  Ada   Lovelace "), a);
  assert.equal(C.callsign("Zoë"), C.callsign("ZOE"));
});
// An independent BigInt version of the hash, so the page's Math.imul arithmetic is checked against something else.
function refHash(name) {
  const M = 0xffffffffn, str = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  let h = 2166136261n;
  for (let i = 0; i < str.length; i++) { h ^= BigInt(str.charCodeAt(i)); h = (h * 16777619n) & M; }
  h ^= h >> 16n; h = (h * 0x85ebca6bn) & M;
  h ^= h >> 13n; h = (h * 0xc2b2ae35n) & M;
  h ^= h >> 16n;
  return Number(h & M);
}
test("callsign: the hash agrees with an independent BigInt implementation", () => {
  for (const n of ["Clive", "Ada Lovelace", "Samuel Morse", "a", "Zoë", "李雷", "visitor 17"]) assert.equal(C.hashName(n), refHash(n), n);
});
test("callsign: pinned values (a change here means every visitor's callsign changed)", () => {
  assert.deepEqual(["Clive", "Ada Lovelace", "Samuel Morse", "Alfred Vail"].map(C.callsign), ["D6TIM", "O8TSG", "Z1NRT", "A3ALA"]);
});
test("callsign: empty or blank names get nothing", () => {
  assert.equal(C.callsign(""), null);
  assert.equal(C.callsign("   \n\t"), null);
  assert.equal(C.callsign(null), null);
  assert.equal(C.callsign(undefined), null);
});
test("callsign: nearby names spread out (no collisions among 200 numbered names, and the letters vary)", () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(C.callsign("visitor " + i));
  assert.ok(seen.size >= 198, "distinct callsigns: " + seen.size);
  const firsts = new Set([...seen].map((c) => c[0]));
  assert.ok(firsts.size >= 20, "first letters used: " + firsts.size);
  const digits = new Set([...seen].map((c) => c[1]));
  assert.equal(digits.size, 10);
});

/* ---- telegrams ------------------------------------------------------------ */
test("at least 12 telegrams, all distinct", () => {
  assert.ok(C.TELEGRAMS.length >= 12, "count " + C.TELEGRAMS.length);
  assert.equal(new Set(C.TELEGRAMS).size, C.TELEGRAMS.length);
});
test("the canonical example is in the bank", () => {
  assert.ok(C.TELEGRAMS.includes("TEA STOP KETTLE IS ON STOP"));
});
test("every telegram is sendable exactly as written: upper case, no skipped characters, short enough to copy", () => {
  for (const t of C.TELEGRAMS) {
    assert.equal(C.normalise(t), t, "normalise changes: " + t);
    assert.deepEqual(C.unsupported(t), [], t);
    assert.ok(t.length >= 15 && t.length <= 48, t.length + ": " + t);
  }
});
test("the bank covers letters, digits and punctuation", () => {
  const all = C.TELEGRAMS.join("");
  assert.ok(/[0-9]/.test(all));
  for (const p of [",", ":", "?", "'", "(", ")", "-", "."]) assert.ok(all.includes(p), "punctuation " + p);
  const letters = new Set(all.replace(/[^A-Z]/g, "").split(""));
  assert.ok(letters.size >= 24, "letters seen: " + letters.size);
});
test("telegrams stay a sensible length at the slowest speed (under two minutes at 5 WPM, no Farnsworth)", () => {
  for (const t of C.TELEGRAMS) assert.ok(sum(C.schedule(t, 5)) < 120000, t);
});
test("pickTelegram: in range, deterministic for a given rand, and never repeats the last one", () => {
  const n = C.TELEGRAMS.length;
  assert.equal(C.pickTelegram(() => 0), 0);
  assert.equal(C.pickTelegram(() => 0.999999), n - 1);
  for (let avoid = 0; avoid < n; avoid++) {
    const got = new Set();
    for (let k = 0; k < 1000; k++) {
      const i = C.pickTelegram(() => k / 1000, avoid);
      assert.ok(i >= 0 && i < n && i !== avoid, "avoid " + avoid + " got " + i);
      got.add(i);
    }
    assert.equal(got.size, n - 1, "every other telegram stays reachable");
  }
  assert.ok(C.pickTelegram(() => 0.5, -1) >= 0);
});

console.log("\n" + passed + " passed" + (process.exitCode ? ", with failures" : ""));
