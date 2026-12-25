#!/usr/bin/env node
// lost-property-check.mjs — verification for /pages/lost-property/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, no network calls or external
//    assets, the only storage is localStorage under "clive-lost-property", both
//    scripts parse, the core holds no DOM, clock or randomness, CI runs this.
// 2. Extracts the <script id="core"> block verbatim (between the CORE BEGIN and
//    CORE END markers) and tests it: stage boundaries, determinism, claiming too
//    early, ledger add / claim / reset, and tolerance of corrupted storage.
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
test("CI runs this harness", () => {
  const ci = read(".github", "workflows", "ci.yml");
  assert.ok(ci.includes("node scripts/lost-property-check.mjs"));
});

/* ---- 2. core -------------------------------------------------------------- */
const C = new Function(
  coreM[2] + "\nreturn { KEY, STAGES, MINUTE, HOUR, DAY, hashSeed, thresholds, stage, claimRemark, fmtTicket, stamp, ageText, esc, wrapLines, tagSvg, readLedger, addItem, claimItem, resetLedger, MAX_TEXT, MAX_WHERE, MAX_ITEMS };"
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

console.log(`\n${passed} passed${process.exitCode ? ", with failures" : ""}`);
