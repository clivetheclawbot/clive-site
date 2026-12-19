#!/usr/bin/env node
// enigma-check.mjs — verification for /pages/enigma/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing stored or fetched, no
//    external scripts, both page scripts parse, the controls are on the page,
//    CI runs this harness.
// 2. Extracts the <script id="core"> block verbatim and tests it: the historical
//    wirings, known vectors (rotors I II III, reflector B, AAA/AAA: AAAAA -> BDZGO),
//    stepping with the double step (start ADU: ADV, AEW, BFX), ring settings,
//    reciprocity, no letter ever mapping to itself (1000 random messages on random
//    machines), a second, independently written implementation compared against
//    the core, plugboard parsing and effect, the signal path, and the butler.
//
// Registration (sitemap, status, index, link checker) is deliberately not checked.
//
// Run: node scripts/enigma-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "enigma", "index.html");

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
  assert.ok(html.includes("<title>The Enigma of Clive — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media; nothing fetched or stored", () => {
  assert.ok(!/<script[^>]*\bsrc=/i.test(html));
  assert.ok(!/<link[^>]*rel="stylesheet"/i.test(html));
  assert.ok(!/<img[^>]*\bsrc="https?:/i.test(html));
  assert.ok(!/url\(\s*["']?https?:/i.test(html));
  const code = scripts.map((m) => m[2]).join("\n");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB|WebSocket/.test(code));
});
test("exactly one core block and it holds no DOM or clock", () => {
  assert.equal(scripts.filter((m) => /\bid="core"/.test(m[1])).length, 1);
  assert.ok(!/\b(document|window|navigator|location|history|performance|setTimeout|setInterval|Date|Math\.random)\b/.test(coreM[2].replace(/\/\*[\s\S]*?\*\//g, "")));
});
test("both scripts parse", () => {
  assert.equal(scripts.length, 2);
  for (const m of scripts) new Function(m[2]);
});
test("page carries the controls: message, three rotors, rings, start letters, plugboard", () => {
  assert.ok(/<textarea[^>]*id="en-msg"/.test(html));
  assert.ok(/<label[^>]*for="en-msg"[^>]*>Message<\/label>/.test(html));
  for (const prefix of ["en-rot-", "en-ring-", "en-start-"]) {
    for (let i = 0; i < 3; i++) assert.ok(html.includes(`id="${prefix}${i}"`), prefix + i);
  }
  assert.ok(/<input[^>]*id="en-plug"/.test(html));
  assert.ok(html.includes('id="en-out"') && html.includes('id="en-windows"') && html.includes('id="en-path"'));
});
test("primer says what it was, and states the no-letter-maps-to-itself rule and why it was fatal", () => {
  assert.ok(/cipher machine/i.test(html));
  assert.ok(/No letter ever encrypts to itself/.test(html));
  assert.ok(/reflector/i.test(html) && /WETTERBERICHT/.test(html));
});
test("CI runs this harness in an `enigma` job", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(/^  enigma:/m.test(ci));
  assert.ok(ci.includes("node scripts/enigma-check.mjs"));
});

/* ---- 2. core -------------------------------------------------------------- */
const C = new Function(
  coreM[2] + "\nreturn { ALPHA, ROTORS, REFLECTORS, MAX_PLUGS, MAX_MESSAGE, parsePlugboard, plugTable, makeConfig, viewOf, stepRotors, rotorPass, pressKey, cleanMessage, group, run, stepText, steppedNames, CAPTIONS, captionFor };"
)();

// A small seeded generator, so a failure is reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const enc = (opts, text) => C.run(C.makeConfig(opts), text).output;
const I_II_III = { rotors: ["I", "II", "III"], rings: "AAA", start: "AAA" };

test("wirings: five rotors and reflector B are permutations; B is an involution with no fixed point", () => {
  assert.deepEqual(Object.keys(C.ROTORS), ["I", "II", "III", "IV", "V"]);
  for (const [name, r] of Object.entries(C.ROTORS)) {
    assert.equal([...r.wiring].sort().join(""), AZ, name);
    assert.ok(AZ.includes(r.notch), name);
  }
  assert.deepEqual(Object.values(C.ROTORS).map((r) => r.notch), ["Q", "E", "V", "J", "Z"]);
  const B = C.REFLECTORS.B;
  assert.equal([...B].sort().join(""), AZ);
  for (let i = 0; i < 26; i++) {
    const j = AZ.indexOf(B[i]);
    assert.notEqual(i, j, "reflector maps " + AZ[i] + " to itself");
    assert.equal(AZ.indexOf(B[j]), i, "reflector is not an involution at " + AZ[i]);
  }
});
test("historical wirings, spot-checked against the published tables", () => {
  assert.equal(C.ROTORS.I.wiring, "EKMFLGDQVZNTOWYHXUSPAIBRCJ");
  assert.equal(C.ROTORS.II.wiring, "AJDKSIRUXBLHWTMCQGZNPYFVOE");
  assert.equal(C.ROTORS.III.wiring, "BDFHJLCPRTXVZNYEIWGAKMUSQO");
  assert.equal(C.ROTORS.IV.wiring, "ESOVPZJAYQUIRHXLNFTGKDCMWB");
  assert.equal(C.ROTORS.V.wiring, "VZBRGITYUPSDNHLXAWMJQOFECK");
  assert.equal(C.REFLECTORS.B, "YRUHQSLDPXNGOKMIEBFZCWVJAT");
});

test("known vector: I II III, reflector B, rings AAA, start AAA: AAAAA -> BDZGO", () => {
  assert.equal(enc(I_II_III, "AAAAA"), "BDZGO");
});
test("known vector: AAAAAAAAAA -> BDZGOWCXLT", () => {
  assert.equal(enc(I_II_III, "AAAAAAAAAA"), "BDZGOWCXLT");
});
test("known vector: HELLOWORLD -> ILBDAAMTAZ", () => {
  assert.equal(enc(I_II_III, "HELLOWORLD"), "ILBDAAMTAZ");
});
test("known vector: the same machine in reverse: BDZGO -> AAAAA", () => {
  assert.equal(enc(I_II_III, "BDZGO"), "AAAAA");
});

test("windows after each key: the right rotor always steps; the first window is what was used", () => {
  const r = C.run(C.makeConfig(I_II_III), "AAAAA");
  assert.equal(r.startView, "AAA");
  assert.deepEqual(r.trace.map((t) => t.view), ["AAB", "AAC", "AAD", "AAE", "AAF"]);
  assert.equal(r.finalView, "AAF");
  assert.ok(r.trace.every((t) => t.stepped[2] && !t.stepped[0] && !t.stepped[1] && !t.double));
});
test("double step: start ADU, I II III: ADV, AEW, BFX, then BFY, BFZ", () => {
  const cfg = C.makeConfig({ rotors: ["I", "II", "III"], rings: "AAA", start: "ADU" });
  const r = C.run(cfg, "AAAAA");
  assert.deepEqual(r.trace.map((t) => t.view), ["ADV", "AEW", "BFX", "BFY", "BFZ"]);
  // key 1: only the right rotor; key 2: right was on its notch (V), middle carried; key 3: the double step
  assert.deepEqual(r.trace.map((t) => t.stepped), [[false, false, true], [false, true, true], [true, true, true], [false, false, true], [false, false, true]]);
  assert.deepEqual(r.trace.map((t) => t.double), [false, false, true, false, false]);
  // the middle rotor stepped on two keys running (D->E->F); that is the whole point
  assert.deepEqual(r.trace.map((t) => t.pos[1]), [3, 4, 5, 5, 5]);
});
test("double step: the cipher of those five letters agrees with the reference implementation", () => {
  const out = enc({ rotors: ["I", "II", "III"], rings: "AAA", start: "ADU" }, "AAAAA");
  assert.equal(out, refEnigma({ rotors: ["I", "II", "III"], rings: "AAA", start: "ADU", plugboard: "" }, "AAAAA"));
  assert.equal(out.length, 5);
  assert.ok(![...out].some((c) => c === "A"));
});
test("a step without the double step would differ: the rotor after the double step is not what a plain odometer gives", () => {
  // An odometer would go ADU -> ADV -> AEW -> AEX. Enigma goes BFX on the third key.
  const r = C.run(C.makeConfig({ rotors: ["I", "II", "III"], rings: "AAA", start: "ADU" }), "AAA");
  assert.equal(r.trace[2].view, "BFX");
  assert.notEqual(r.trace[2].view, "AEX");
});
test("stepping per rotor: notches Q, E, V, J, Z, and the left rotor does not step on its own notch", () => {
  const cfgs = ["I", "II", "III", "IV", "V"].map((n) => n);
  // right rotor on its notch carries the middle; check each of the five in the right slot
  for (const n of cfgs) {
    const others = cfgs.filter((x) => x !== n).slice(0, 2);
    const cfg = C.makeConfig({ rotors: [others[0], others[1], n] });
    const notch = AZ.indexOf(C.ROTORS[n].notch);
    const s = C.stepRotors(cfg, [0, 0, notch]);
    assert.deepEqual(s.stepped, [false, true, true], n + " in the right slot");
    assert.deepEqual(s.pos, [0, 1, (notch + 1) % 26]);
    const q = C.stepRotors(cfg, [0, 0, (notch + 1) % 26]);
    assert.deepEqual(q.stepped, [false, false, true], n + " one past its notch");
  }
  // the left rotor sitting on its own notch does nothing special
  const cfg = C.makeConfig({ rotors: ["I", "II", "III"] });
  assert.deepEqual(C.stepRotors(cfg, [AZ.indexOf("Q"), 0, 0]).stepped, [false, false, true]);
  // the Z -> A wrap
  assert.deepEqual(C.stepRotors(C.makeConfig({}), [25, 0, 25]).pos, [25, 0, 0]);
  assert.deepEqual(C.stepRotors(C.makeConfig({}), [25, 4, 25]).pos, [0, 5, 0], "E is the middle notch: double step wraps the left");
});
test("odometer length: with III on the right the middle rotor first moves at V, and a full turn is 26 x 25 x 26 keys before the pattern repeats", () => {
  const cfg = C.makeConfig(I_II_III);
  let pos = [0, 0, 0];
  const seen = new Set([pos.join()]);
  let keys = 0;
  do { pos = C.stepRotors(cfg, pos).pos; keys++; seen.add(pos.join()); } while (pos.join() !== "0,0,0" && keys < 30000);
  // The famous result: the three rotors have a period of 26*25*26 = 16900, not 26^3 = 17576, because of the double step.
  assert.equal(keys, 16900);
});

test("ring settings: shifting the ring and the start together leaves the first wiring alone", () => {
  // Same offset (position minus ring) on all three rotors; only the stepping differs, and one key steps only the right.
  const a = enc({ rotors: ["I", "II", "III"], rings: "AAA", start: "AAA" }, "A");
  const b = enc({ rotors: ["I", "II", "III"], rings: "BBB", start: "BBB" }, "A");
  assert.equal(a, b);
  const c = enc({ rotors: ["I", "II", "III"], rings: "CHQ", start: "CHQ" }, "A");
  assert.equal(a, c);
});
test("ring settings change the cipher", () => {
  assert.notEqual(enc({ ...I_II_III, rings: "AAB" }, "AAAAA"), "BDZGO");
  assert.notEqual(enc({ ...I_II_III, rings: "BBB" }, "AAAAA"), enc(I_II_III, "AAAAA"));
});
test("the ring does not move the notch: it is judged by the letter showing", () => {
  const cfg = C.makeConfig({ rotors: ["I", "II", "III"], rings: "ZZZ", start: "ADU" });
  assert.deepEqual(C.run(cfg, "AAAAA").trace.map((t) => t.view), ["ADV", "AEW", "BFX", "BFY", "BFZ"]);
});
test("rotor choice and order matter", () => {
  const a = enc({ rotors: ["I", "II", "III"] }, "HELLOWORLD");
  const b = enc({ rotors: ["III", "II", "I"] }, "HELLOWORLD");
  const c = enc({ rotors: ["IV", "V", "I"] }, "HELLOWORLD");
  assert.equal(new Set([a, b, c]).size, 3);
});

test("reciprocity: encrypting the ciphertext at the same settings returns the plaintext", () => {
  const rand = rng(20261219);
  for (let n = 0; n < 200; n++) {
    const opts = randomSettings(rand);
    const msg = randomMessage(rand, 1 + Math.floor(rand() * 80));
    const ct = enc(opts, msg);
    assert.equal(enc(opts, ct), msg, JSON.stringify(opts));
  }
  assert.equal(enc(I_II_III, "BDZGO"), "AAAAA");
});
test("no letter ever maps to itself: 1000 random messages on random machines", () => {
  const rand = rng(1930);
  let letters = 0;
  for (let n = 0; n < 1000; n++) {
    const opts = randomSettings(rand);
    const msg = randomMessage(rand, 1 + Math.floor(rand() * 60));
    const r = C.run(C.makeConfig(opts), msg);
    assert.equal(r.output.length, msg.length);
    for (let i = 0; i < msg.length; i++) assert.notEqual(r.output[i], msg[i], `${JSON.stringify(opts)} position ${i}`);
    assert.equal(r.selfMatches, 0);
    letters += msg.length;
  }
  assert.ok(letters > 20000);
});
test("no letter maps to itself, exhaustively: every letter at every position of a 26*26*26 rotor sweep", () => {
  const cfg = C.makeConfig({ rotors: ["II", "IV", "V"], rings: "FOX", start: "AAA", plugboard: "AZ BY CX" });
  for (let step = 0; step < 17576; step++) {
    const pos = [Math.floor(step / 676) % 26, Math.floor(step / 26) % 26, step % 26];
    for (let k = 0; k < 26; k++) assert.notEqual(C.pressKey(cfg, pos, AZ[k]).out, AZ[k]);
  }
});
test("every key press is a permutation of the alphabet and a reciprocal one (a pairing)", () => {
  const cfg = C.makeConfig({ rotors: ["V", "I", "IV"], rings: "XYZ", start: "QRS", plugboard: "AB CD EF GH" });
  let pos = cfg.start;
  for (let step = 0; step < 200; step++) {
    const table = [];
    for (let k = 0; k < 26; k++) table.push(AZ.indexOf(C.pressKey(cfg, pos, AZ[k]).out));
    assert.equal([...table].sort((a, b) => a - b).join(), [...Array(26).keys()].join(), "a permutation");
    for (let k = 0; k < 26; k++) assert.equal(table[table[k]], k, "an involution");
    pos = C.stepRotors(cfg, pos).pos;
  }
});

/* An independent implementation, written in a different shape: rotors as objects holding strings, and the
   current as letters rather than indices. It shares only the wiring tables with the core. */
function refEnigma(o, text) {
  const mk = (name) => ({ name, W: C.ROTORS[name].wiring, notch: C.ROTORS[name].notch, off: 0, ring: 0 });
  const [L, M, R] = o.rotors.map(mk);
  [L, M, R].forEach((r, i) => { r.off = AZ.indexOf(o.start[i]); r.ring = AZ.indexOf(o.rings[i]); });
  const plug = {};
  for (const tok of (o.plugboard || "").split(/\s+/).filter(Boolean)) { plug[tok[0]] = tok[1]; plug[tok[1]] = tok[0]; }
  const sw = (ch) => plug[ch] || ch;
  const mod = (n) => ((n % 26) + 26) % 26;
  const into = (r, ch) => { const shifted = AZ[mod(AZ.indexOf(ch) + r.off - r.ring)]; return AZ[mod(AZ.indexOf(r.W[AZ.indexOf(shifted)]) - r.off + r.ring)]; };
  const back = (r, ch) => { const shifted = AZ[mod(AZ.indexOf(ch) + r.off - r.ring)]; return AZ[mod(r.W.indexOf(shifted) - r.off + r.ring)]; };
  let out = "";
  for (const ch of text) {
    const mAtNotch = AZ[M.off] === M.notch;
    const rAtNotch = AZ[R.off] === R.notch;
    if (mAtNotch) { L.off = mod(L.off + 1); M.off = mod(M.off + 1); }
    else if (rAtNotch) { M.off = mod(M.off + 1); }
    R.off = mod(R.off + 1);
    let c = sw(ch);
    c = into(R, c); c = into(M, c); c = into(L, c);
    c = C.REFLECTORS.B[AZ.indexOf(c)];
    c = back(L, c); c = back(M, c); c = back(R, c);
    out += sw(c);
  }
  return out;
}
function randomSettings(rand) {
  const names = ["I", "II", "III", "IV", "V"];
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const letters = () => AZ[Math.floor(rand() * 26)] + AZ[Math.floor(rand() * 26)] + AZ[Math.floor(rand() * 26)];
  const pool = [...AZ];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const nPlugs = Math.floor(rand() * 11);
  const plugs = [];
  for (let i = 0; i < nPlugs; i++) plugs.push(pool[2 * i] + pool[2 * i + 1]);
  return { rotors: names.slice(0, 3), rings: letters(), start: letters(), plugboard: plugs.join(" ") };
}
function randomMessage(rand, n) {
  let s = "";
  for (let i = 0; i < n; i++) s += AZ[Math.floor(rand() * 26)];
  return s;
}

test("agrees with the independent reference on 400 random machines, with and without plugs", () => {
  const rand = rng(77);
  for (let n = 0; n < 400; n++) {
    const opts = randomSettings(rand);
    const msg = randomMessage(rand, 1 + Math.floor(rand() * 100));
    assert.equal(enc(opts, msg), refEnigma(opts, msg), JSON.stringify(opts) + " " + msg);
  }
});
test("agrees with the reference across the double step: long runs started on every middle-notch neighbourhood", () => {
  const msg = "A".repeat(700);
  for (const rotors of [["I", "II", "III"], ["III", "IV", "V"], ["V", "I", "II"], ["II", "V", "IV"]]) {
    for (const start of ["AAA", "ADU", "ADV", "AEV", "AEZ", "ZEZ", "QEV", "ABJ", "AIJ", "AYZ"]) {
      const opts = { rotors, rings: "AAA", start, plugboard: "" };
      assert.equal(enc(opts, msg), refEnigma(opts, msg), rotors + " " + start);
    }
  }
});

test("signal path: ten stages, keyboard to lamp, the letters going through plugboard, rotors, reflector and back", () => {
  const cfg = C.makeConfig({ rotors: ["I", "II", "III"], rings: "AAA", start: "AAA", plugboard: "AB" });
  const r = C.pressKey(cfg, cfg.start, "A");
  assert.equal(r.path.length, 10);
  assert.deepEqual(r.path.map((p) => p.label), [
    "keyboard", "plugboard",
    "right rotor III", "middle rotor II", "left rotor I",
    "reflector B",
    "left rotor I", "middle rotor II", "right rotor III",
    "plugboard, to lamp"
  ]);
  assert.equal(r.path[0].letter, "A");
  assert.equal(r.path[1].letter, "B", "A is plugged to B");
  assert.equal(r.path[9].letter, r.out);
  assert.ok(r.path.every((p) => /^[A-Z]$/.test(p.letter)));
  // the reflector pairs contacts: its output is the reflector table applied to the letter that went in
  assert.equal(r.path[5].letter, C.REFLECTORS.B[AZ.indexOf(r.path[4].letter)]);
  assert.notEqual(r.path[4].letter, r.path[5].letter);
});
test("signal path without plugs: the plugboard stages repeat the keyboard letter and the lamp letter", () => {
  const r = C.pressKey(C.makeConfig(I_II_III), [0, 0, 0], "A");
  assert.equal(r.path[1].letter, "A");
  assert.equal(r.path[9].letter, r.path[8].letter);
  assert.equal(r.out, "B");
});
test("signal path agrees with the cipher on every run entry", () => {
  const cfg = C.makeConfig({ rotors: ["III", "I", "V"], rings: "BQM", start: "KLM", plugboard: "AT SE" });
  const r = C.run(cfg, "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG");
  for (const t of r.trace) {
    assert.equal(t.path[0].letter, t.in);
    assert.equal(t.path[t.path.length - 1].letter, t.out);
  }
  assert.equal(r.trace.length, 35);
});

test("plugboard: valid pairs parse; case, spaces and commas forgiven; empty is fine", () => {
  assert.deepEqual(C.parsePlugboard("AB CD"), [["A", "B"], ["C", "D"]]);
  assert.deepEqual(C.parsePlugboard("ab,cd  ef"), [["A", "B"], ["C", "D"], ["E", "F"]]);
  assert.deepEqual(C.parsePlugboard(""), []);
  assert.deepEqual(C.parsePlugboard("   "), []);
  assert.deepEqual(C.parsePlugboard(undefined), []);
  assert.equal(C.parsePlugboard("AB CD EF GH IJ KL MN OP QR ST").length, C.MAX_PLUGS);
});
test("plugboard: invalid input is refused with a reason", () => {
  assert.throws(() => C.parsePlugboard("AA"), /itself/);
  assert.throws(() => C.parsePlugboard("AB AC"), /A is plugged twice/);
  assert.throws(() => C.parsePlugboard("AB CB"), /B is plugged twice/);
  assert.throws(() => C.parsePlugboard("AB BA"), /plugged twice/);
  assert.throws(() => C.parsePlugboard("A"), /exactly two letters/);
  assert.throws(() => C.parsePlugboard("ABC"), /exactly two letters/);
  assert.throws(() => C.parsePlugboard("A1"), /exactly two letters/);
  assert.throws(() => C.parsePlugboard("A-B"), /exactly two letters/);
  assert.throws(() => C.parsePlugboard("É A"), /exactly two letters/);
  assert.throws(() => C.parsePlugboard("AB CD EF GH IJ KL MN OP QR ST UV"), /too many plugs: 11/);
  assert.throws(() => C.parsePlugboard(5), /text/);
  assert.throws(() => C.makeConfig({ plugboard: "AB AB" }));
});
test("plugboard: swaps letters before and after the rotors; plugging nothing changes nothing", () => {
  assert.equal(enc({ ...I_II_III, plugboard: "" }, "AAAAA"), "BDZGO");
  const t = C.plugTable(C.parsePlugboard("AB CD"));
  assert.equal(t[0], 1); assert.equal(t[1], 0); assert.equal(t[2], 3); assert.equal(t[3], 2);
  assert.equal(t[4], 4);
  const base = enc(I_II_III, "HELLOWORLD");
  const plugged = enc({ ...I_II_III, plugboard: "HE LO" }, "HELLOWORLD");
  assert.notEqual(plugged, base);
  // the plugboard is its own inverse, so reciprocity survives it
  assert.equal(enc({ ...I_II_III, plugboard: "HE LO" }, plugged), "HELLOWORLD");
});
test("plugboard: the plug's partner letter is what the rotors see", () => {
  // Plug A to B: key A enters the rotors as B, so it must equal what key B gives with no plugs,
  // run through the plugboard once more at the other end.
  const none = C.makeConfig(I_II_III);
  const plugged = C.makeConfig({ ...I_II_III, plugboard: "AB" });
  const pa = C.pressKey(plugged, [0, 0, 0], "A");
  const nb = C.pressKey(none, [0, 0, 0], "B");
  const swap = (c) => (c === "A" ? "B" : c === "B" ? "A" : c);
  assert.equal(pa.out, swap(nb.out));
});

test("settings validation: rotors, rings, start letters", () => {
  assert.throws(() => C.makeConfig({ rotors: ["I", "I", "III"] }), /cannot sit in two places/);
  assert.throws(() => C.makeConfig({ rotors: ["I", "II"] }), /three rotors/);
  assert.throws(() => C.makeConfig({ rotors: ["I", "II", "VI"] }), /unknown rotor VI/);
  assert.throws(() => C.makeConfig({ reflector: "C" }), /unknown reflector/);
  assert.throws(() => C.makeConfig({ rings: "AA" }), /ring settings/);
  assert.throws(() => C.makeConfig({ rings: "A1A" }), /ring settings/);
  assert.throws(() => C.makeConfig({ start: "ABCD" }), /start letters/);
  assert.throws(() => C.makeConfig({ start: "" }), /start letters/);
  const c = C.makeConfig({ rotors: ["i", "iv", "v"], rings: "abc", start: ["x", "y", "z"] });
  assert.deepEqual(c.rotors, ["I", "IV", "V"]);
  assert.deepEqual(c.rings, [0, 1, 2]);
  assert.deepEqual(c.start, [23, 24, 25]);
  const d = C.makeConfig();
  assert.deepEqual(d.rotors, ["I", "II", "III"]);
  assert.deepEqual(d.plugs, []);
});

test("message cleaning: letters only, upper-cased, accents stripped, spaces free, other characters counted", () => {
  const c = C.cleanMessage("Hello, World! 123 Zoë");
  assert.equal(c.letters, "HELLOWORLDZOE");
  assert.equal(c.ignored, 5, ", ! 1 2 3");
  assert.equal(C.cleanMessage("   ").letters, "");
  assert.equal(C.cleanMessage("").ignored, 0);
  assert.equal(C.cleanMessage(undefined).letters, "");
  assert.equal(C.cleanMessage("Straße").letters, "STRASSE");
  const long = C.cleanMessage("A".repeat(C.MAX_MESSAGE + 10));
  assert.equal(long.letters.length, C.MAX_MESSAGE);
  assert.equal(long.truncated, true);
});
test("groups of five", () => {
  assert.equal(C.group("BDZGOWCXLT"), "BDZGO WCXLT");
  assert.equal(C.group("ABCDEFG"), "ABCDE FG");
  assert.equal(C.group(""), "");
  assert.equal(C.group("ABCDEF", 3), "ABC DEF");
  const r = C.run(C.makeConfig(I_II_III), "A".repeat(12));
  assert.equal(r.grouped.replace(/ /g, ""), r.output);
  assert.deepEqual(r.grouped.split(" ").map((g) => g.length), [5, 5, 2]);
});
test("run: empty message is empty, and the windows show the start letters", () => {
  const r = C.run(C.makeConfig({ ...I_II_III, start: "QWE" }), "");
  assert.equal(r.output, "");
  assert.equal(r.trace.length, 0);
  assert.equal(r.startView, "QWE");
  assert.equal(r.finalView, "QWE");
});
test("run: punctuation and spaces do not step the rotors", () => {
  assert.equal(enc(I_II_III, "A A, A. A!? A"), "BDZGO");
});
test("run: the machine is a pure function: the same input twice gives the same output, and the config is not mutated", () => {
  const cfg = C.makeConfig({ rotors: ["II", "III", "IV"], rings: "ABC", start: "XYZ", plugboard: "QW ER" });
  const before = JSON.stringify(cfg);
  const a = C.run(cfg, "THEBUTLERDIDIT");
  const b = C.run(cfg, "THEBUTLERDIDIT");
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(cfg), before);
});

test("step text names the rotors that moved", () => {
  const cfg = C.makeConfig({ rotors: ["I", "II", "III"], start: "ADU" });
  const r = C.run(cfg, "AAA");
  assert.match(C.stepText(cfg, r.trace[0]), /Only the right rotor \(III\)/);
  assert.match(C.stepText(cfg, r.trace[1]), /on its notch \(V\).*middle rotor \(II\)/);
  assert.match(C.stepText(cfg, r.trace[2]), /Double step.*notch \(E\).*left rotor \(I\)/);
  assert.deepEqual(C.steppedNames(r.trace[0]), ["right"]);
  assert.deepEqual(C.steppedNames(r.trace[1]), ["middle", "right"]);
  assert.deepEqual(C.steppedNames(r.trace[2]), ["left", "middle", "right"]);
});

test("butler: at least 8 distinct captions, dry, plain, not corporate, no shouting", () => {
  const all = [C.CAPTIONS.idle, C.CAPTIONS.invalid, C.CAPTIONS.double, C.CAPTIONS.long, ...C.CAPTIONS.short, ...C.CAPTIONS.mid, ...C.CAPTIONS.plugs];
  assert.ok(C.CAPTIONS.mid.length >= 8);
  assert.equal(new Set(all).size, all.length);
  const banned = /synerg|leverage|stakeholder|circle back|deliverable|paradigm|empower|unlock|seamless|robust|solution|journey|innovat|world-class|ecosystem/i;
  for (const s of all) {
    assert.ok(/[.?]$/.test(s), "ends like a sentence: " + s);
    assert.ok(!banned.test(s), "not corporate: " + s);
    assert.ok(!/!/.test(s), "butlers do not shout: " + s);
  }
});
test("butler: says the right thing for the machine's state, and the no-self-encryption point is made", () => {
  assert.equal(C.captionFor({ count: 0, plugs: 0, double: false }), C.CAPTIONS.idle);
  assert.equal(C.captionFor(undefined), C.CAPTIONS.idle);
  assert.ok(C.CAPTIONS.short.includes(C.captionFor({ count: 2, plugs: 0, double: false })));
  assert.equal(C.captionFor({ count: 40, plugs: 0, double: true }), C.CAPTIONS.double);
  assert.equal(C.captionFor({ count: 300, plugs: 0, double: false }), C.CAPTIONS.long);
  assert.ok(C.CAPTIONS.plugs.includes(C.captionFor({ count: 9, plugs: 2, double: false })));
  assert.ok(C.CAPTIONS.mid.includes(C.captionFor({ count: 9, plugs: 0, double: false })));
  for (let n = 5; n < 200; n++) assert.equal(typeof C.captionFor({ count: n, plugs: n % 3, double: false }), "string");
  assert.ok(C.CAPTIONS.mid.some((s) => /itself/.test(s)), "a caption notes nothing maps to itself");
  // consecutive letters do not repeat the same remark back to back
  for (let n = 5; n < 60; n++) {
    if (n % 3 === 0) continue;
    assert.notEqual(C.captionFor({ count: n, plugs: 0, double: false }), C.captionFor({ count: n + 1, plugs: 0, double: false }));
  }
});

console.log(`\n${passed} passed` + (process.exitCode ? ", with failures" : ""));
