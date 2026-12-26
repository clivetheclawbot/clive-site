#!/usr/bin/env node
// lost-property-check.mjs — verification for /pages/lost-property/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, no network calls or external
//    assets, the only storage is localStorage under "clive-lost-property", both
//    scripts parse, the core holds no DOM, clock or randomness, CI runs this.
// 2. Extracts the <script id="core"> block verbatim (between the CORE BEGIN and
//    CORE END markers) and tests it: stage boundaries, determinism, claiming too
//    early, ledger add / claim / reset, and tolerance of corrupted storage.
// 3. The "draw the item" sketch (16 x 16 cells, 64 lowercase hex characters):
//    encodeSketch / decodeSketch round trips and known vectors, validSketch and
//    malformed strings, legacy tickets with no sketch, a malformed sketch being
//    dropped while its ticket is kept, blank drawings stored as no sketch, the
//    tag's "Sketch supplied by owner" box, the ledger thumbnail, the butler's
//    sketch captions, and the pad markup in the page.
//
// Registration (sitemap, status, index, link checker) is deliberately not checked.
//
// Run: node scripts/lost-property-check.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const html = read("pages", "lost-property", "index.html");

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
  assert.ok(html.includes("<title>The Lost Property Office of Clive — clive.kieranajp.uk</title>"));
});
test("self-contained: no external scripts, styles or media; no network calls", () => {
  assert.ok(!/<script[^>]*\bsrc=/i.test(html));
  assert.ok(!/<link[^>]*rel="stylesheet"/i.test(html));
  assert.ok(!/<img[^>]*\bsrc=/i.test(html));
  assert.ok(!/url\(\s*["']?https?:/i.test(html));
  const code = stripComments(scripts.map((m) => m[2]).join("\n"));
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|sessionStorage|document\.cookie|indexedDB|WebSocket|importScripts/.test(code));
});
test("the one store is localStorage under clive-lost-property", () => {
  assert.ok(/var KEY = "clive-lost-property";/.test(coreM[2]));
  assert.ok(/window\.localStorage/.test(scripts[1][2]));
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
test("page carries the form: item, where, submit, burn, ledger", () => {
  assert.ok(/<form[^>]*id="lp-form"/.test(html));
  assert.ok(/<input[^>]*id="lp-item"/.test(html));
  assert.ok(/<input[^>]*id="lp-where"/.test(html));
  assert.ok(/id="lp-burn"[^>]*>Burn the ledger</.test(html));
  assert.ok(/id="lp-list"/.test(html));
  assert.ok(/for="lp-item"/.test(html) && /for="lp-where"/.test(html));
});
test("page carries the sketch pad: labelled group, clear button, pointer events, keys", () => {
  assert.ok(/id="lp-pad"[^>]*role="group"/.test(html));
  assert.ok(/id="lp-sketch-clear"[^>]*>Clear sketch</.test(html));
  assert.ok(/id="lp-sketch-label"[^>]*>Draw the item/.test(html));
  // the pad sits between the item field and the where field, inside the one form
  const form = html.slice(html.indexOf('<form id="lp-form"'), html.indexOf("</form>"));
  assert.ok(form.indexOf('id="lp-item"') < form.indexOf('id="lp-pad"'));
  assert.ok(form.indexOf('id="lp-pad"') < form.indexOf('id="lp-where"'));
  assert.equal((html.match(/<form\b/g) || []).length, 1);
  const dom = scripts[1][2];
  for (const ev of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) assert.ok(dom.includes('"' + ev + '"'), ev);
  for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) assert.ok(dom.includes('"' + k + '"'), k);
  assert.ok(/aria-pressed/.test(dom) && /touch-action:\s*none/.test(html));
});
test("no new routes: the page links only where it already did", () => {
  const hrefs = [...html.matchAll(/<a[^>]*href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, ["/pages/"]);
});
test("CI runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(ci.includes("node scripts/lost-property-check.mjs"));
});

/* ---- 2. core -------------------------------------------------------------- */
const C = new Function(
  coreM[2] + "\nreturn { KEY, STAGES, MINUTE, HOUR, DAY, hashSeed, thresholds, stage, claimRemark, fmtTicket, stamp, ageText, esc, wrapLines, tagSvg, readLedger, addItem, claimItem, resetLedger, MAX_TEXT, MAX_WHERE, MAX_ITEMS, validTicket, encodeSketch, decodeSketch, validSketch, cleanSketch, sketchThumbSvg, sketchRemark, SKETCH_MISSING, SKETCH_ATTACHED };"
)();
const { MINUTE, HOUR, DAY } = C;

/* A plain storage stub, optionally broken. */
function makeStorage(initial, opts = {}) {
  const m = new Map(initial === undefined ? [] : [[C.KEY, initial]]);
  return {
    m,
    getItem(k) { if (opts.throwGet) throw new Error("denied"); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (opts.throwSet) throw new Error("quota"); m.set(k, String(v)); },
    removeItem(k) { if (opts.throwRemove) throw new Error("denied"); m.delete(k); }
  };
}
const T0 = Date.UTC(2026, 11, 14, 9, 30, 0);
const mk = (n, text, at = T0) => ({ n, text, where: "", at, claimed: null });

test("stage labels are the documented six, in order", () => {
  assert.deepEqual(C.STAGES.map((s) => s.label), [
    "being looked into", "sighted", "found, but in the wrong cloakroom",
    "found, and it has opinions", "found, and now on the staff rota",
    "unclaimed, sent to auction, fetched \u00a34"
  ]);
});
test("under a minute is always 'being looked into'; one minute exactly is 'sighted'", () => {
  for (let n = 1; n <= 50; n++) {
    const t = mk(n, "item " + n);
    assert.equal(C.stage(t, T0).index, 0);
    assert.equal(C.stage(t, T0).label, "being looked into");
    assert.equal(C.stage(t, T0 + MINUTE - 1).index, 0);
    assert.equal(C.stage(t, T0 + MINUTE).index, 1);
    assert.equal(C.stage(t, T0 + MINUTE).label, "sighted");
  }
});
test("30 days exactly is the auction, and 30 days less a millisecond is not", () => {
  for (let n = 1; n <= 50; n++) {
    const t = mk(n, "umbrella " + n);
    assert.equal(C.stage(t, T0 + 30 * DAY - 1).index, 4);
    const s = C.stage(t, T0 + 30 * DAY);
    assert.equal(s.index, 5);
    assert.equal(s.final, true);
    assert.equal(s.nextAtMs, null);
    assert.ok(s.label.endsWith("fetched \u00a34"));
    assert.equal(C.stage(t, T0 + 400 * DAY).index, 5);
  }
});
test("thresholds are strictly increasing and the jittered ones stay in their bands (500 seeds)", () => {
  for (let n = 1; n <= 500; n++) {
    const th = C.thresholds(C.hashSeed(n, "thing " + (n * 7)));
    assert.equal(th[0], 0);
    assert.equal(th[1], MINUTE);
    assert.equal(th[5], 30 * DAY);
    for (let i = 1; i < th.length; i++) assert.ok(th[i] > th[i - 1], `seed ${n}: stage ${i} not after ${i - 1}`);
    assert.ok(th[2] >= 0.75 * HOUR - 1 && th[2] <= 1.5 * HOUR + 1);
    assert.ok(th[3] >= 0.75 * DAY - 1 && th[3] <= 1.5 * DAY + 1);
    assert.ok(th[4] >= 0.75 * 7 * DAY - 1 && th[4] <= 1.5 * 7 * DAY + 1);
  }
});
test("stage index never goes backwards as time passes, and reaches every stage", () => {
  for (let n = 1; n <= 30; n++) {
    const t = mk(n, "scarf " + n);
    let prev = 0; const seen = new Set();
    for (let m = 0; m <= 40 * 24 * 12; m++) { // every 5 minutes for 40 days
      const i = C.stage(t, T0 + m * 5 * MINUTE).index;
      assert.ok(i >= prev, "went backwards");
      prev = i; seen.add(i);
    }
    assert.equal(seen.size, 6);
  }
});
test("stage boundaries follow nextAtMs exactly", () => {
  const t = mk(3, "a left glove");
  for (let k = 0; k < 5; k++) {
    // walk: find the stage at a point, then check its nextAtMs flips the stage
    const probe = [0, MINUTE, 2 * HOUR, 2 * DAY, 12 * DAY][k];
    const s = C.stage(t, T0 + probe);
    assert.equal(s.index, k);
    assert.equal(C.stage(t, s.nextAtMs - 1).index, k);
    assert.equal(C.stage(t, s.nextAtMs).index, k + 1);
  }
});
test("deterministic: same ticket and time give an identical report, every time", () => {
  const a = mk(7, "my train of thought");
  const b = JSON.parse(JSON.stringify(a));
  for (const dt of [0, 30e3, 61e3, 3 * HOUR, 26 * HOUR, 9 * DAY, 31 * DAY]) {
    assert.deepEqual(C.stage(a, T0 + dt), C.stage(b, T0 + dt));
    assert.equal(C.claimRemark(a, T0 + dt), C.claimRemark(b, T0 + dt));
  }
});
test("seeded: ticket number and item text both change the report", () => {
  assert.notEqual(C.hashSeed(1, "glove"), C.hashSeed(2, "glove"));
  assert.notEqual(C.hashSeed(1, "glove"), C.hashSeed(1, "gloves"));
  const ths = new Set();
  for (let n = 1; n <= 40; n++) ths.add(C.thresholds(C.hashSeed(n, "glove"))[3]);
  assert.ok(ths.size > 20, "thresholds barely vary with ticket number");
  const ths2 = new Set();
  for (let i = 0; i < 40; i++) ths2.add(C.thresholds(C.hashSeed(1, "glove" + i))[3]);
  assert.ok(ths2.size > 20, "thresholds barely vary with item text");
  const notes = new Set();
  for (let n = 1; n <= 60; n++) notes.add(C.stage(mk(n, "x"), T0 + 90 * MINUTE).note);
  assert.ok(notes.size > 1, "notes never vary");
});
test("clock skew: a ticket from the future, or with a junk date, is just 'being looked into'", () => {
  assert.equal(C.stage(mk(1, "x"), T0 - 5 * DAY).index, 0);
  assert.equal(C.stage({ n: 1, text: "x", at: NaN, claimed: null }, T0).index, 0);
  assert.equal(C.stage(mk(1, "x"), Infinity).index, 0);
});
test("claim too early: 'Patience, sir.'", () => {
  for (let n = 1; n <= 30; n++) {
    assert.ok(C.claimRemark(mk(n, "wallet"), T0 + 10 * 1000).startsWith("Patience, sir."));
  }
});
test("claim remarks depend on the stage and mention the auction price at the end", () => {
  const t = mk(4, "bicycle");
  const seen = new Set();
  for (const dt of [0, 2 * MINUTE, 2 * HOUR, 2 * DAY, 12 * DAY, 40 * DAY]) seen.add(C.claimRemark(t, T0 + dt));
  assert.equal(seen.size, 6);
  assert.ok(C.claimRemark(t, T0 + 40 * DAY).includes("\u00a34"));
  assert.ok(!C.claimRemark(t, T0 + 2 * MINUTE).startsWith("Patience"));
});
test("every stage has notes and claim remarks, none empty", () => {
  for (const s of C.STAGES) {
    assert.ok(s.notes.length >= 2 && s.claims.length >= 2);
    for (const x of [...s.notes, ...s.claims]) assert.ok(x.length > 5);
  }
});

test("ticket numbers and stamps format", () => {
  assert.equal(C.fmtTicket(1), "LP-0001");
  assert.equal(C.fmtTicket(42), "LP-0042");
  assert.equal(C.fmtTicket(12345), "LP-12345");
  assert.equal(C.stamp(Date.UTC(2026, 11, 14, 23, 59)), "14 DEC 2026");
  assert.equal(C.stamp(Date.UTC(2024, 1, 29)), "29 FEB 2024");
  assert.equal(C.stamp(Date.UTC(2026, 0, 1)), "1 JAN 2026");
  assert.equal(C.stamp(0), "1 JAN 1970");
  for (let i = 0; i < 400; i++) {
    const ms = Date.UTC(2020, 0, 1) + i * 9 * DAY + 12345;
    const d = new Date(ms);
    const want = `${d.getUTCDate()} ${["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    assert.equal(C.stamp(ms), want);
  }
});
test("ages read sensibly", () => {
  assert.equal(C.ageText(0), "just now");
  assert.equal(C.ageText(59e3), "59 seconds ago");
  assert.equal(C.ageText(MINUTE), "1 minute ago");
  assert.equal(C.ageText(5 * MINUTE), "5 minutes ago");
  assert.equal(C.ageText(HOUR), "1 hour ago");
  assert.equal(C.ageText(DAY), "1 day ago");
  assert.equal(C.ageText(45 * DAY), "45 days ago");
  assert.equal(C.ageText(-5), "just now");
});
test("the tag is an SVG with the ticket number and stamp, and user text is escaped", () => {
  const t = { n: 1, text: 'a <script>alert("x")</script> & \'more\'', where: "<b>here</b>", at: T0, claimed: null };
  const svg = C.tagSvg(t);
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
  assert.ok(svg.includes("LP-0001") && svg.includes("14 DEC 2026"));
  assert.ok(!svg.includes("<script") && !svg.includes("<b>"));
  assert.ok(svg.includes("&lt;"));
  assert.ok(C.tagSvg(mk(2, "x")).includes("not stated"));
  // long text is cut, never overflowing the tag
  const long = C.tagSvg(mk(3, "w".repeat(120)));
  assert.ok(long.includes("\u2026"));
});
test("wrapLines respects width and line count", () => {
  assert.deepEqual(C.wrapLines("a b c", 20, 3), ["a b c"]);
  assert.deepEqual(C.wrapLines("hello wonderful world", 10, 3), ["hello", "wonderful", "world"]);
  const l = C.wrapLines("one two three four five six seven eight nine ten eleven twelve", 10, 2);
  assert.equal(l.length, 2);
  assert.ok(l.every((x) => x.length <= 10));
  assert.ok(l[1].endsWith("\u2026"));
  assert.deepEqual(C.wrapLines("", 10, 2), []);
});

test("ledger: add issues sequential tickets, stores them, and survives a reload", () => {
  const st = makeStorage();
  const a = C.addItem(st, "  my  left   glove ", "  the 8.14  ", T0);
  assert.equal(a.ok, true);
  assert.equal(a.saved, true);
  assert.equal(a.ticket.n, 1);
  assert.equal(a.ticket.text, "my left glove");
  assert.equal(a.ticket.where, "the 8.14");
  const b = C.addItem(st, "a Tuesday", "", T0 + 5000);
  assert.equal(b.ticket.n, 2);
  assert.equal(b.ticket.where, "");
  const l = C.readLedger(st);
  assert.deepEqual(l.items.map((t) => t.n), [1, 2]);
  assert.equal(l.next, 3);
  assert.equal(l.recovered, false);
  assert.ok(st.m.has("clive-lost-property"));
  assert.equal(st.m.size, 1);
});
test("ledger: empty and whitespace-only items are refused; length is capped", () => {
  const st = makeStorage();
  assert.deepEqual(C.addItem(st, "", "x", T0), { ok: false, reason: "empty" });
  assert.deepEqual(C.addItem(st, "   \n\t ", "x", T0), { ok: false, reason: "empty" });
  assert.deepEqual(C.addItem(st, null, "x", T0), { ok: false, reason: "empty" });
  assert.equal(st.m.size, 0, "refused item must not write");
  const r = C.addItem(st, "z".repeat(500), "y".repeat(500), T0);
  assert.equal(r.ticket.text.length, C.MAX_TEXT);
  assert.equal(r.ticket.where.length, C.MAX_WHERE);
});
test("ledger: the shelves fill up", () => {
  const st = makeStorage();
  for (let i = 0; i < C.MAX_ITEMS; i++) assert.equal(C.addItem(st, "item " + i, "", T0).ok, true);
  assert.deepEqual(C.addItem(st, "one more", "", T0), { ok: false, reason: "full" });
});
test("ledger: claim closes the ticket with a stage-dependent remark, once", () => {
  const st = makeStorage();
  C.addItem(st, "wallet", "", T0);
  const early = C.claimItem(st, 1, T0 + 20 * 1000);
  assert.equal(early.ok, true);
  assert.equal(early.stage.index, 0);
  assert.ok(early.remark.startsWith("Patience, sir."));
  assert.equal(early.ticket.claimed.index, 0);
  const l = C.readLedger(st);
  assert.equal(l.items[0].claimed.remark, early.remark);
  assert.equal(l.items[0].claimed.at, T0 + 20 * 1000);
  const again = C.claimItem(st, 1, T0 + 30 * 1000);
  assert.equal(again.ok, false);
  assert.equal(again.reason, "closed");
  assert.equal(C.readLedger(st).items[0].claimed.remark, early.remark, "a closed ticket must not be rewritten");
});
test("ledger: late claim gets the auction remark; unknown ticket is refused", () => {
  const st = makeStorage();
  C.addItem(st, "wallet", "", T0);
  C.addItem(st, "hat", "", T0);
  const late = C.claimItem(st, 2, T0 + 31 * DAY);
  assert.equal(late.stage.index, 5);
  assert.ok(late.remark.includes("\u00a34"));
  assert.equal(C.claimItem(st, 99, T0).ok, false);
  assert.equal(C.claimItem(st, 99, T0).reason, "unknown");
  const l = C.readLedger(st);
  assert.equal(l.items[0].claimed, null, "other tickets untouched");
});
test("ledger: ticket numbers are not reused after a claim", () => {
  const st = makeStorage();
  C.addItem(st, "a", "", T0);
  C.claimItem(st, 1, T0);
  assert.equal(C.addItem(st, "b", "", T0).ticket.n, 2);
});
test("ledger: reset (burn) empties storage and numbering restarts", () => {
  const st = makeStorage();
  C.addItem(st, "a", "", T0); C.addItem(st, "b", "", T0);
  const l = C.resetLedger(st);
  assert.deepEqual(l.items, []);
  assert.equal(l.next, 1);
  assert.equal(st.m.size, 0);
  assert.deepEqual(C.readLedger(st).items, []);
  assert.equal(C.addItem(st, "c", "", T0).ticket.n, 1);
  // burning an empty ledger is harmless
  assert.deepEqual(C.resetLedger(makeStorage()).items, []);
});

const corrupted = [
  ["not JSON", "{{{ nope"],
  ["empty string", ""],
  ["JSON null", "null"],
  ["a number", "42"],
  ["a string", '"hello"'],
  ["an array", "[1,2,3]"],
  ["items not an array", '{"v":1,"next":3,"items":"lots"}'],
  ["truncated", '{"v":1,"next":2,"items":[{"n":1,"text":"glo']
];
for (const [name, raw] of corrupted) {
  test(`corrupted storage (${name}): reads as an empty ledger, flagged, and can be written to`, () => {
    const st = makeStorage(raw);
    const l = C.readLedger(st);
    assert.deepEqual(l.items, []);
    assert.equal(l.next, 1);
    if (raw !== "null") assert.equal(l.recovered, true);
    const r = C.addItem(st, "fresh start", "", T0);
    assert.equal(r.ok, true);
    assert.equal(r.ticket.n, 1);
    assert.deepEqual(C.readLedger(st).items.map((t) => t.text), ["fresh start"]);
    assert.equal(C.readLedger(st).recovered, false);
    assert.doesNotThrow(() => C.resetLedger(st));
  });
}
test("corrupted entries are dropped, good ones kept, numbering stays ahead of survivors", () => {
  const raw = JSON.stringify({
    v: 1, next: 2,
    items: [
      { n: 1, text: "good", where: "here", at: T0, claimed: null },
      { n: "2", text: "string number", at: T0 },
      { n: 3, text: "", at: T0 },
      { n: 4, text: "no date" },
      null, 7, "x",
      { n: 5, text: "dup", at: T0 }, { n: 5, text: "dup again", at: T0 },
      { n: 6, text: "bad claim", at: T0, claimed: { at: "never", index: 99, remark: 5 } },
      { n: 9, text: "<img onerror=x>", at: T0, claimed: { at: T0 + 1, index: 2, remark: "Quite." } }
    ]
  });
  const l = C.readLedger(makeStorage(raw));
  assert.deepEqual(l.items.map((t) => t.n), [1, 5, 6, 9]);
  assert.equal(l.items[2].claimed, null);
  assert.equal(l.items[3].claimed.remark, "Quite.");
  assert.equal(l.recovered, true);
  assert.equal(l.next, 10, "next must clear the highest surviving ticket");
});
test("a stored 'next' that is too low or junk cannot cause a duplicate ticket number", () => {
  for (const nx of [0, -4, "7", null, 1.5e300]) {
    const raw = JSON.stringify({ v: 1, next: nx, items: [{ n: 3, text: "x", at: T0 }] });
    const st = makeStorage(raw);
    const r = C.addItem(st, "y", "", T0);
    assert.ok(r.ticket.n >= 4, "next " + nx);
  }
});
test("storage that throws: reads empty, writes report unsaved, nothing crashes", () => {
  const noRead = makeStorage(undefined, { throwGet: true });
  assert.deepEqual(C.readLedger(noRead).items, []);
  const noWrite = makeStorage(undefined, { throwSet: true });
  const r = C.addItem(noWrite, "thing", "", T0);
  assert.equal(r.ok, true);
  assert.equal(r.saved, false);
  assert.equal(r.ledger.items.length, 1);
  const noRemove = makeStorage("{}", { throwRemove: true });
  assert.doesNotThrow(() => C.resetLedger(noRemove));
  assert.equal(C.resetLedger(noRemove).saved, false);
});

/* ---- 3. sketch ------------------------------------------------------------ */
const blankCells = () => new Array(256).fill(0);
/* A deterministic pseudo-random pattern, so failures are reproducible. */
function pattern(seed, density = 0.5) {
  let s = seed >>> 0 || 1;
  return Array.from({ length: 256 }, () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 < density ? 1 : 0; });
}
const SK = pattern(7);
const SKS = C.encodeSketch(SK);
const smiley = (() => { const c = blankCells(); for (const [x, y] of [[5,4],[10,4],[4,9],[5,10],[6,11],[7,11],[8,11],[9,11],[10,10],[11,9]]) c[y * 16 + x] = 1; return C.encodeSketch(c); })();
const rectCount = (svg) => (svg.match(/<rect /g) || []).length;

test("sketch: known vectors (64 hex chars, first cell is the top bit)", () => {
  assert.equal(C.encodeSketch(blankCells()), "0".repeat(64));
  assert.equal(C.encodeSketch(new Array(256).fill(1)), "f".repeat(64));
  const first = blankCells(); first[0] = 1;
  assert.equal(C.encodeSketch(first), "8" + "0".repeat(63));
  const last = blankCells(); last[255] = 1;
  assert.equal(C.encodeSketch(last), "0".repeat(63) + "1");
  const c5 = blankCells(); c5[5] = 1; // second nibble, second bit
  assert.equal(C.encodeSketch(c5), "04" + "0".repeat(62));
  const row1 = blankCells(); for (let x = 0; x < 16; x++) row1[16 + x] = 1; // whole second row
  assert.equal(C.encodeSketch(row1), "0000ffff" + "0".repeat(56));
  assert.equal(C.encodeSketch(blankCells()).length, 64);
});
test("sketch: encode / decode round-trips for 300 patterns, edge densities included", () => {
  for (let i = 1; i <= 300; i++) {
    const cells = pattern(i * 977, [0, 0.02, 0.5, 0.98, 1][i % 5]);
    const str = C.encodeSketch(cells);
    assert.equal(str.length, 64);
    assert.ok(C.validSketch(str));
    assert.deepEqual(C.decodeSketch(str), cells);
    assert.equal(C.encodeSketch(C.decodeSketch(str)), str);
  }
  // every single cell on its own
  for (let i = 0; i < 256; i++) {
    const c = blankCells(); c[i] = 1;
    const d = C.decodeSketch(C.encodeSketch(c));
    assert.equal(d.reduce((a, b) => a + b, 0), 1);
    assert.equal(d[i], 1);
  }
});
test("sketch: encode accepts booleans, ignores junk cells, tolerates short or non-array input", () => {
  assert.equal(C.encodeSketch(SK.map((v) => v === 1)), SKS);
  assert.equal(C.encodeSketch(SK.map((v) => (v ? 1 : "0"))), SKS, "the string '0' is not ink");
  assert.equal(C.encodeSketch([1]), "8" + "0".repeat(63));
  for (const bad of [null, undefined, "1111", 5, {}]) assert.equal(C.encodeSketch(bad), "0".repeat(64));
  assert.equal(C.encodeSketch(new Array(400).fill(1)), "f".repeat(64), "extra cells are ignored");
});
test("sketch: decode always gives 256 cells of 0 or 1", () => {
  const d = C.decodeSketch(SKS);
  assert.equal(d.length, 256);
  assert.ok(d.every((v) => v === 0 || v === 1));
});
test("sketch: malformed strings are invalid and decode to null", () => {
  const good = "0123456789abcdef".repeat(4);
  assert.ok(C.validSketch(good));
  const bad = [
    "", "0", good.slice(1), good + "0", good.slice(0, 32), "f".repeat(65), "f".repeat(63),
    good.toUpperCase(), good.slice(0, 63) + "g", good.slice(0, 63) + "z", good.slice(0, 63) + " ",
    " " + good.slice(1), good + "\n", good.slice(0, 62) + "0x", "0x" + good.slice(2),
    good.slice(0, 32) + "-" + good.slice(33), good.slice(0, 63) + "\u00e9", '"><script>alert(1)</script>' + good,
    null, undefined, 0, 1, 1e63, true, {}, [], [good], { toString() { return good; } }, new String(good)
  ];
  for (const b of bad) {
    assert.equal(C.validSketch(b), false, "validSketch accepted " + JSON.stringify(b));
    assert.equal(C.decodeSketch(b), null, "decodeSketch accepted " + JSON.stringify(b));
    assert.equal(C.cleanSketch(b), "");
  }
});
test("sketch: a blank drawing is valid but is stored as no sketch", () => {
  const z = "0".repeat(64);
  assert.equal(C.validSketch(z), true);
  assert.equal(C.cleanSketch(z), "");
  assert.equal(C.cleanSketch(SKS), SKS);
  const st = makeStorage();
  const r = C.addItem(st, "a left glove", "", T0, z);
  assert.equal(r.ok, true);
  assert.equal(r.ticket.sketch, "");
  assert.equal(C.tagSvg(r.ticket).includes("Sketch supplied by owner"), false);
});

test("ledger: a sketch is stored on the ticket in the one localStorage key and survives a reload", () => {
  const st = makeStorage();
  const a = C.addItem(st, "my left glove", "the 8.14", T0, SKS);
  assert.equal(a.ok, true);
  assert.equal(a.ticket.sketch, SKS);
  C.addItem(st, "a Tuesday", "", T0 + 1);
  const l = C.readLedger(st);
  assert.equal(l.recovered, false);
  assert.equal(l.items[0].sketch, SKS);
  assert.equal(l.items[1].sketch, "", "no sketch given means none");
  assert.deepEqual(C.decodeSketch(l.items[0].sketch), SK);
  assert.equal(st.m.size, 1);
  assert.ok(st.m.get("clive-lost-property").includes('"sketch":"' + SKS + '"'));
  // claiming keeps the sketch
  C.claimItem(st, 1, T0 + 5 * DAY);
  assert.equal(C.readLedger(st).items[0].sketch, SKS);
});
test("ledger: addItem drops a malformed sketch and still issues the ticket", () => {
  for (const bad of ["xyz", "F".repeat(64), "f".repeat(63), 12345, {}, ["f"], null, undefined]) {
    const st = makeStorage();
    const r = C.addItem(st, "umbrella", "", T0, bad);
    assert.equal(r.ok, true);
    assert.equal(r.ticket.sketch, "");
    assert.equal(C.readLedger(st).items[0].sketch, "");
  }
});
test("legacy tickets (no sketch field) are accepted by validTicket and readLedger, unflagged", () => {
  const legacy = { n: 4, text: "scarf", where: "pier", at: T0, claimed: null };
  const t = C.validTicket(legacy);
  assert.ok(t);
  assert.equal(t.sketch, "");
  assert.equal(t.text, "scarf");
  assert.equal(t.where, "pier");
  const raw = JSON.stringify({ v: 1, next: 6, items: [
    legacy,
    { n: 5, text: "hat", at: T0, claimed: { at: T0 + 1, index: 1, remark: "Quite." } }
  ] });
  const l = C.readLedger(makeStorage(raw));
  assert.deepEqual(l.items.map((x) => x.n), [4, 5]);
  assert.ok(l.items.every((x) => x.sketch === ""));
  assert.equal(l.items[1].claimed.remark, "Quite.");
  assert.equal(l.recovered, false, "an old ticket is not damage");
  assert.equal(l.next, 6);
  // and "sketch": "" or null on disk are fine too
  for (const sk of ["", null]) assert.equal(C.validTicket({ ...legacy, sketch: sk }).sketch, "");
  // an old ticket still renders a tag, the old size
  assert.ok(C.tagSvg(l.items[0]).includes('viewBox="0 0 240 380"'));
});
test("a malformed stored sketch is dropped, not the ticket; the damage is flagged", () => {
  const badOnes = ["nonsense", "F".repeat(64), "f".repeat(65), 7, true, {}, ["a"], "<svg onload=x>"];
  for (const bad of badOnes) {
    const raw = JSON.stringify({ v: 1, next: 3, items: [
      { n: 1, text: "keeps its ticket", where: "here", at: T0, claimed: null, sketch: bad },
      { n: 2, text: "good sketch", at: T0, sketch: SKS }
    ] });
    const l = C.readLedger(makeStorage(raw));
    assert.deepEqual(l.items.map((x) => x.n), [1, 2], "ticket lost for sketch " + JSON.stringify(bad));
    assert.equal(l.items[0].text, "keeps its ticket");
    assert.equal(l.items[0].where, "here");
    assert.equal(l.items[0].sketch, "");
    assert.equal(l.items[1].sketch, SKS);
    assert.equal(l.recovered, true);
    assert.equal(C.validTicket({ n: 1, text: "x", at: T0, sketch: bad }).sketch, "");
  }
  // an all-zero stored sketch is well-formed, so it is normalised quietly
  const z = C.readLedger(makeStorage(JSON.stringify({ v: 1, next: 2, items: [{ n: 1, text: "x", at: T0, sketch: "0".repeat(64) }] })));
  assert.equal(z.items[0].sketch, "");
  assert.equal(z.recovered, false);
});
test("ledger: a ticket with a bad sketch is rewritten clean on the next write", () => {
  const raw = JSON.stringify({ v: 1, next: 2, items: [{ n: 1, text: "x", at: T0, sketch: "junk" }] });
  const st = makeStorage(raw);
  C.addItem(st, "y", "", T0, SKS);
  assert.ok(!st.m.get("clive-lost-property").includes("junk"));
  assert.deepEqual(C.readLedger(st).items.map((t) => t.sketch), ["", SKS]);
});

test("tagSvg: with a sketch, a labelled box draws exactly the inked cells", () => {
  const t = { n: 3, text: "a left glove", where: "the 8.14", at: T0, claimed: null, sketch: smiley };
  const svg = C.tagSvg(t);
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
  assert.ok(svg.includes("Sketch supplied by owner"));
  assert.ok(svg.includes('data-role="sketch"'));
  assert.ok(svg.includes('viewBox="0 0 240 494"'));
  // the sketch group has two frame rects plus one rect per horizontal run of ink
  const g = svg.slice(svg.indexOf('<g data-role="sketch">'), svg.indexOf("</g>", svg.indexOf('<g data-role="sketch">')));
  const cells = C.decodeSketch(smiley);
  let runs = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cells[y * 16 + x] && (x === 0 || !cells[y * 16 + x - 1])) runs++;
  assert.equal(rectCount(g), 2 + runs);
  // every ink rect sits inside the 80 x 80 drawing area at (80,330)
  for (const m of g.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="#2a1a10"/g)) {
    const [x, y, w, hgt] = m.slice(1).map(Number);
    assert.ok(x >= 80 && y >= 330 && x + w <= 160 && y + hgt <= 410 && hgt === 5 && w % 5 === 0);
  }
  // the usual content is still there, the stamp moved with the taller tag
  assert.ok(svg.includes("LP-0003") && svg.includes("14 DEC 2026") && svg.includes("the 8.14"));
  assert.ok(svg.includes("with a sketch supplied by the owner"));
});
test("tagSvg: a full-ink sketch draws 16 row runs; the sketch box clears the stamp", () => {
  const svg = C.tagSvg({ ...mk(1, "x"), sketch: "f".repeat(64) });
  const g = svg.slice(svg.indexOf('<g data-role="sketch">'), svg.indexOf("</g>", svg.indexOf('<g data-role="sketch">')));
  assert.equal(rectCount(g), 2 + 16);
  const boxBottom = 310 + 108, stampTop = Number(/<rect x="46" y="(\d+)"/.exec(svg)[1]);
  assert.ok(stampTop > boxBottom, "stamp overlaps the sketch box");
  const bottom = Number(/230,(\d+) 10,/.exec(svg)[1]);
  assert.ok(bottom > stampTop + 34 + 8, "stamp spills off the tag");
});
test("tagSvg: no sketch means no box and the original size; a bad sketch cannot inject markup", () => {
  for (const sk of [undefined, "", "0".repeat(64), "nonsense", '"><script>alert(1)</script>', 5, null, {}]) {
    const svg = C.tagSvg({ ...mk(1, "glove"), sketch: sk });
    assert.ok(!svg.includes("Sketch supplied by owner"), JSON.stringify(sk));
    assert.ok(svg.includes('viewBox="0 0 240 380"'));
    assert.ok(!svg.includes("<script"));
    assert.ok(!svg.includes("data-role"));
  }
  // and the old output for an old ticket is byte-identical to a ticket with sketch ""
  assert.equal(C.tagSvg(mk(2, "x")), C.tagSvg({ ...mk(2, "x"), sketch: "" }));
});
test("tagSvg: the sketch tag's user text is still escaped", () => {
  const svg = C.tagSvg({ n: 1, text: "<b>x</b>", where: "<i>y</i>", at: T0, claimed: null, sketch: SKS });
  assert.ok(!svg.includes("<b>") && !svg.includes("<i>"));
  assert.ok(svg.includes("&lt;b&gt;"));
});
test("thumbnail: an SVG of the same ink, empty for no or bad sketch", () => {
  const th = C.sketchThumbSvg(smiley);
  assert.ok(th.startsWith("<svg") && th.endsWith("</svg>"));
  assert.ok(th.includes('viewBox="0 0 16 16"'));
  assert.ok(th.includes("aria-label"));
  let runs = 0; const cells = C.decodeSketch(smiley);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cells[y * 16 + x] && (x === 0 || !cells[y * 16 + x - 1])) runs++;
  assert.equal(rectCount(th), runs);
  for (const bad of ["", "0".repeat(64), "junk", null, undefined, 3]) assert.equal(C.sketchThumbSvg(bad), "");
});
test("butler: dry caption for a missing sketch, a varied one for an attached sketch, deterministic", () => {
  assert.equal(C.SKETCH_MISSING, "No sketch. We shall work from the description and optimism.");
  assert.equal(C.sketchRemark(mk(1, "glove")), C.SKETCH_MISSING);
  assert.equal(C.sketchRemark({ ...mk(1, "glove"), sketch: "" }), C.SKETCH_MISSING);
  assert.equal(C.sketchRemark({ ...mk(1, "glove"), sketch: "bad" }), C.SKETCH_MISSING);
  assert.equal(C.sketchRemark(null), C.SKETCH_MISSING);
  const seen = new Set();
  for (let n = 1; n <= 60; n++) {
    const t = { ...mk(n, "glove " + n), sketch: SKS };
    const r = C.sketchRemark(t);
    assert.ok(C.SKETCH_ATTACHED.includes(r));
    assert.notEqual(r, C.SKETCH_MISSING);
    assert.equal(r, C.sketchRemark({ ...t }));
    seen.add(r);
  }
  assert.ok(seen.size > 1, "the remarks never vary");
  assert.ok(C.SKETCH_ATTACHED.every((x) => x.length > 20));
});

console.log(`\n${passed} passed${process.exitCode ? ", with failures" : ""}`);
