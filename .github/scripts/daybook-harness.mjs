#!/usr/bin/env node
// daybook-harness.mjs — verification for /pages/daybook/.
//
// 1. Static checks: no Jekyll frontmatter, en-GB, nothing fetched, no
//    location API, the storage key is present, the page script parses.
// 2. Loads the page's CORE block (between the CORE:start / CORE:end markers)
//    verbatim into a sandbox and checks it against published almanac values:
//    London's solstice day length, an equatorial day, Tromso's polar night and
//    polar day, a southern-hemisphere event that crosses UTC midnight, the
//    moon's new and full phases in November 2026, plus the butler's
//    instruction table and the stored-state rules.
//
// Tolerances are the honest ones: the NOAA equations are good to a minute or
// so at these latitudes, and a mean-lunation moon is good to about half a day.
//
// Run: node .github/scripts/daybook-harness.mjs   (exit 1 on any failure)

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const html = readFileSync(join(ROOT, "pages", "daybook", "index.html"), "utf8");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { console.error("FAIL " + name + "\n     " + (e && e.message)); process.exitCode = 1; }
}

/* ---- 1. static ------------------------------------------------------------ */
test("no frontmatter, doctype, en-GB", () => {
  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(!/^---/.test(html));
  assert.ok(/<html lang="en-GB">/.test(html));
});
test("title style and storage key", () => {
  assert.ok(html.includes("<title>The Daybook of the Lamp-Lighter — clive.kieranajp.uk</title>"));
  assert.ok(html.includes('KEY = "clive-daybook-v1"'));
});
test("self-contained: no external scripts, styles, fetches or location API", () => {
  assert.ok(!/<script[^>]+src=/i.test(html));
  assert.ok(!/<link[^>]+rel="stylesheet"/i.test(html));
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|importScripts/.test(html));
  assert.ok(!/geolocation/i.test(html), "the page must never mention, let alone request, geolocation");
});
test("the plain storage sentence and a forget button are on the page", () => {
  assert.ok(html.includes("This page stores, in this browser only and under the name <code>clive-daybook-v1</code>"));
  assert.ok(/id="forget"[^>]*>Forget me</.test(html));
});
test("six preset cities", () => {
  for (const c of ["London", "Edinburgh", "Cape Town", "Berlin", "New York", "Sydney"]) {
    assert.ok(new RegExp('data-lat="[^"]+" data-lon="[^"]+">' + c + "<").test(html), c);
  }
});
test("the whole page script parses", () => {
  const src = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(src, "no inline script");
  new Function(src[1]); // throws on a syntax error; does not run it
});

/* ---- 2. load CORE --------------------------------------------------------- */
const m = html.match(/\/\* CORE:start[^*]*\*\/([\s\S]*?)\/\* CORE:end \*\//);
if (!m) { console.error("FAIL could not find the CORE block"); process.exit(1); }
const C = new Function(
  m[1] + `
  return { KEY, SYN, sunDay, lightingUp, kettleTime, dayDelta, fortnight, moonInfo, moonLitPath, season, instruction,
    instructionVariants, INSTR, fmtLen, fmtDelta, deltaRemark, parseState, recordVisit, freshState, daysBetween,
    dayIndex, addDays, dateKey, parseKey };`
)();

const LONDON = [51.5074, -0.1278], EQUATOR = [0, 0], TROMSO = [69.6492, 18.9553], SYDNEY = [-33.8688, 151.2093],
  NYC = [40.7128, -74.006], CAPE = [-33.9249, 18.4241];
const min = (ms) => ms / 60000;
const utcMin = (ms) => { const d = new Date(ms); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60; };
const near = (actual, expected, tol, what) =>
  assert.ok(Math.abs(actual - expected) <= tol, what + ": got " + actual.toFixed(2) + ", expected " + expected + " ± " + tol);

/* ---- the sun -------------------------------------------------------------- */
test("London 2026-12-21: day length about 7h49m", () => {
  const s = C.sunDay(2026, 12, 21, ...LONDON);
  assert.equal(s.state, "normal");
  near(s.lengthSec / 60, 7 * 60 + 49, 3, "length (minutes)");
  near(utcMin(s.sunrise), 8 * 60 + 4, 3, "sunrise UTC (GMT in winter)");
  near(utcMin(s.sunset), 15 * 60 + 53, 3, "sunset UTC");
});
test("London 2026-06-21: day length about 16h38m", () => {
  const s = C.sunDay(2026, 6, 21, ...LONDON);
  near(s.lengthSec / 60, 16 * 60 + 38, 4, "length (minutes)");
});
test("equator: day length about twelve hours (a little over, for refraction)", () => {
  for (const [y, mo, d] of [[2026, 3, 20], [2026, 6, 21], [2026, 12, 21]]) {
    const L = C.sunDay(y, mo, d, ...EQUATOR).lengthSec / 3600;
    assert.ok(L > 11.8 && L < 12.3, y + "-" + mo + "-" + d + ": " + L);
  }
});
test("New York 2026-12-21: day length about 9h15m", () => {
  near(C.sunDay(2026, 12, 21, ...NYC).lengthSec / 60, 9 * 60 + 15, 4, "length (minutes)");
});
test("Sydney 2026-12-21: about 14h24m, and sunrise lands on the previous UTC day", () => {
  const s = C.sunDay(2026, 12, 21, ...SYDNEY);
  near(s.lengthSec / 60, 14 * 60 + 24, 4, "length (minutes)");
  assert.ok(s.sunrise < Date.UTC(2026, 11, 21), "sunrise 05:41 AEDT is 18:41 UTC the day before");
  near(utcMin(s.sunrise), 18 * 60 + 41, 4, "sunrise UTC");
  near(utcMin(s.sunset), 9 * 60 + 5, 4, "sunset UTC");
});
test("Cape Town is in its summer on 2026-12-21 and in its winter on 2026-06-21", () => {
  assert.ok(C.sunDay(2026, 12, 21, ...CAPE).lengthSec > 14 * 3600);
  assert.ok(C.sunDay(2026, 6, 21, ...CAPE).lengthSec < 10.2 * 3600);
});
test("Tromso 2026-12-21: polar night", () => {
  const s = C.sunDay(2026, 12, 21, ...TROMSO);
  assert.equal(s.state, "polarNight");
  assert.equal(s.sunrise, null);
  assert.equal(s.sunset, null);
  assert.equal(s.lengthSec, 0);
  assert.equal(C.lightingUp(s), null);
});
test("Tromso 2026-06-21: polar day", () => {
  const s = C.sunDay(2026, 6, 21, ...TROMSO);
  assert.equal(s.state, "polarDay");
  assert.equal(s.sunset, null);
  assert.equal(s.lengthSec, 86400);
  assert.equal(s.civilDusk, null);
  assert.equal(C.lightingUp(s), null);
});
test("the poles do not blow up", () => {
  assert.equal(C.sunDay(2026, 12, 21, 90, 0).state, "polarNight");
  assert.equal(C.sunDay(2026, 12, 21, -90, 0).state, "polarDay");
  assert.equal(C.sunDay(2026, 6, 21, 90, 0).state, "polarDay");
});
test("every day of 2026 at ten latitudes gives a finite, ordered answer", () => {
  for (const lat of [-80, -66.5, -45, -10, 0, 10, 45, 60, 66.6, 80]) {
    for (let n = 0; n < 365; n += 5) {
      const a = C.addDays(2026, 1, 1, n), s = C.sunDay(a.y, a.m, a.d, lat, 0);
      assert.ok(Number.isFinite(s.lengthSec) && s.lengthSec >= 0 && s.lengthSec <= 86400, lat + " " + n + ": " + s.lengthSec);
      if (s.state === "normal") assert.ok(s.sunrise < s.sunset && s.sunset < s.sunrise + 86400000, lat + " " + n);
    }
  }
});
test("lighting-up time is exactly sunset + 30 minutes", () => {
  const s = C.sunDay(2026, 10, 3, ...LONDON);
  assert.equal(C.lightingUp(s) - s.sunset, 30 * 60000);
  assert.equal(s.sunrise - C.kettleTime(s), 15 * 60000);
});
test("civil dusk comes after sunset by 25 to 60 minutes in London in autumn", () => {
  const s = C.sunDay(2026, 10, 3, ...LONDON);
  const gap = min(s.civilDusk - s.sunset);
  assert.ok(gap > 25 && gap < 60, "gap " + gap);
});
test("civil dusk can fail to happen: London at midsummer has none at 60N", () => {
  assert.equal(C.sunDay(2026, 6, 21, 62, 0).civilDusk, null);
  assert.notEqual(C.sunDay(2026, 6, 21, ...LONDON).civilDusk, null);
});
test("Tromso in polar night still has a civil dusk (the sun gets within 6 degrees)", () => {
  assert.notEqual(C.sunDay(2026, 12, 21, ...TROMSO).civilDusk, null);
});

/* ---- gained / lost -------------------------------------------------------- */
test("London gains about 3 minutes a day at the March equinox, loses about 3 at the September one", () => {
  const up = C.dayDelta(2026, 3, 20, ...LONDON), down = C.dayDelta(2026, 9, 23, ...LONDON);
  assert.ok(up > 120 && up < 240, "March " + up);
  assert.ok(down < -120 && down > -240, "September " + down);
});
test("London at the December solstice: the change is a few seconds, not minutes", () => {
  assert.ok(Math.abs(C.dayDelta(2026, 12, 21, ...LONDON)) < 30);
});
test("London in November loses daylight, in February gains it", () => {
  assert.ok(C.dayDelta(2026, 11, 10, ...LONDON) < -60);
  assert.ok(C.dayDelta(2026, 2, 10, ...LONDON) > 60);
});
test("Sydney in November gains daylight (the other way round)", () => {
  assert.ok(C.dayDelta(2026, 11, 10, ...SYDNEY) > 0);
});
test("polar transitions are big, polar plateaus are zero", () => {
  assert.equal(C.dayDelta(2026, 6, 21, ...TROMSO), 0);
  assert.equal(C.dayDelta(2026, 12, 21, ...TROMSO), 0);
  let big = false;
  for (let n = 0; n < 60; n++) {
    const a = C.addDays(2026, 1, 1, n);
    if (Math.abs(C.dayDelta(a.y, a.m, a.d, ...TROMSO)) > 600) big = true;
  }
  assert.ok(big, "Tromso's sun comes back in January with a jump of more than ten minutes a day");
});
test("fortnight: 14 days, today at index 7, consecutive keys", () => {
  const f = C.fortnight(2026, 12, 28, ...LONDON);
  assert.equal(f.length, 14);
  assert.equal(f[0].key, "2026-12-21");
  assert.equal(f[7].key, "2026-12-28");
  assert.equal(f[13].key, "2027-01-03");
  assert.equal(f[7].lengthSec, C.sunDay(2026, 12, 28, ...LONDON).lengthSec);
  assert.ok(f[13].lengthSec > f[0].lengthSec, "days lengthen after the solstice");
});

/* ---- the moon ------------------------------------------------------------- */
const angDist = (age) => Math.min(age, C.SYN - age); // days from new
test("new moon about 2026-11-09 (within a day)", () => {
  const mi = C.moonInfo(Date.UTC(2026, 10, 9, 12));
  assert.ok(angDist(mi.age) < 1, "age " + mi.age);
  assert.ok(mi.illum < 0.01, "illum " + mi.illum);
  assert.equal(mi.name, "New Moon");
});
test("full moon about 2026-11-24 (within a day)", () => {
  const mi = C.moonInfo(Date.UTC(2026, 10, 24, 12));
  assert.ok(Math.abs(mi.age - C.SYN / 2) < 1, "age " + mi.age);
  assert.ok(mi.illum > 0.98, "illum " + mi.illum);
  assert.equal(mi.name, "Full Moon");
});
test("the day before and the day after are not new/full by name when a week out", () => {
  assert.equal(C.moonInfo(Date.UTC(2026, 10, 16, 12)).name, "First Quarter");
  assert.equal(C.moonInfo(Date.UTC(2026, 11, 2, 12)).name, "Last Quarter");
});
test("moon ages stay in [0, SYN) including before the epoch", () => {
  for (const y of [1950, 1999, 2000, 2026, 2099]) {
    const a = C.moonInfo(Date.UTC(y, 5, 1)).age;
    assert.ok(a >= 0 && a < C.SYN, y + " " + a);
  }
});
test("moon path: a full circle at full, a sliver at new, mirrored when waning", () => {
  assert.ok(/A20,20 0 0,1 [^ ]+ A20\.00,20 0 0,1 /.test(C.moonLitPath(0.5, 20, 22, 22).d), "full: terminator on the far side");
  assert.ok(/A20\.00,20 0 0,0 /.test(C.moonLitPath(0.0, 20, 22, 22).d), "new: terminator hugs the limb");
  assert.equal(C.moonLitPath(0.25, 20, 22, 22).mirror, false);
  assert.equal(C.moonLitPath(0.75, 20, 22, 22).mirror, true);
});

/* ---- the butler ----------------------------------------------------------- */
test("seasons flip with the hemisphere; the tropics have none", () => {
  assert.equal(C.season(51.5, 12), "winter");
  assert.equal(C.season(-33.9, 12), "summer");
  assert.equal(C.season(51.5, 4), "spring");
  assert.equal(C.season(-33.9, 4), "autumn");
  assert.equal(C.season(51.5, 7), "summer");
  assert.equal(C.season(-33.9, 7), "winter");
  assert.equal(C.season(51.5, 10), "autumn");
  assert.equal(C.season(-33.9, 10), "spring");
  assert.equal(C.season(0, 1), "tropic");
  assert.equal(C.season(-14.9, 7), "tropic");
});
test("at least 12 instruction variants, none empty or duplicated", () => {
  assert.ok(C.instructionVariants() >= 12, "variants " + C.instructionVariants());
  const all = Object.values(C.INSTR).flat();
  assert.equal(new Set(all).size, all.length);
  for (const t of all) assert.ok(t.length > 20);
});

const fmtUTC = (ms) => { const d = new Date(Math.round(ms / 60000) * 60000); return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
const instr = (y, mo, d, lat, lon) => C.instruction({ y, m: mo, d, lat, sd: C.sunDay(y, mo, d, lat, lon), fmt: fmtUTC, fmtLen: C.fmtLen });
test("instruction is deterministic and has no unfilled tokens, every day of the year, every latitude", () => {
  for (const [lat, lon] of [LONDON, SYDNEY, EQUATOR, TROMSO, CAPE, NYC]) {
    for (let n = 0; n < 365; n++) {
      const a = C.addDays(2026, 1, 1, n), t = instr(a.y, a.m, a.d, lat, lon);
      assert.equal(t, instr(a.y, a.m, a.d, lat, lon));
      assert.ok(!/[{}]/.test(t), t);
      assert.ok(!/\s{2}|\(\s*\)|at \./.test(t), "blank where a time should be: " + t);
    }
  }
});
test("instruction quotes the real lighting-up time", () => {
  const sd = C.sunDay(2026, 12, 21, ...LONDON);
  const lamps = fmtUTC(C.lightingUp(sd));
  const seen = new Set();
  // winter has five variants; five consecutive days around the solstice use them all (times shift by seconds)
  for (let n = 0; n < 5; n++) { const t = instr(2026, 12, 17 + n, ...LONDON); seen.add(t); assert.ok(t.includes("16:2") || t.includes("16:3"), t); }
  assert.equal(seen.size, 5);
  assert.ok(lamps.startsWith("16:2") || lamps.startsWith("16:3"), lamps);
});
test("instruction varies day to day and by hemisphere", () => {
  const days = new Set();
  for (let n = 0; n < 30; n++) { const a = C.addDays(2026, 6, 1, n); days.add(instr(a.y, a.m, a.d, ...LONDON)); }
  assert.ok(days.size >= 5, "distinct London summer instructions " + days.size);
  assert.notEqual(instr(2026, 12, 21, ...LONDON), instr(2026, 12, 21, ...CAPE));
  const southJune = new Set();
  for (let n = 0; n < 5; n++) { const a = C.addDays(2026, 6, 1, n); southJune.add(instr(a.y, a.m, a.d, ...CAPE)); }
  const winterSet = new Set(C.INSTR.winter.map((t) => t.split("{")[0]));
  for (const t of southJune) assert.ok([...winterSet].some((p) => t.startsWith(p)), "Cape Town in June reads from the winter table: " + t);
});
test("polar instructions: night talks of lamps, day talks of curtains", () => {
  assert.ok(/lamps/i.test(instr(2026, 12, 21, ...TROMSO)));
  assert.ok(/curtains/i.test(instr(2026, 6, 21, ...TROMSO)));
  assert.ok(!/\d\d:\d\d/.test(instr(2026, 12, 21, ...TROMSO)));
});
test("formatters", () => {
  assert.equal(C.fmtLen(7 * 3600 + 49 * 60 + 29), "7h 49m");
  assert.equal(C.fmtLen(86400), "24h 00m");
  assert.equal(C.fmtLen(0), "0h 00m");
  assert.equal(C.fmtDelta(127), "2m 07s");
  assert.equal(C.fmtDelta(-127.4), "2m 07s");
  assert.equal(C.fmtDelta(4324), "1h 12m 04s");
  assert.equal(C.fmtDelta(0.2), "0m 00s");
});
test("delta remarks cover gain, loss, none, plateau and regime change", () => {
  assert.ok(C.deltaRemark(90, "normal", "normal", 0).length > 10);
  assert.ok(C.deltaRemark(-90, "normal", "normal", 1).length > 10);
  assert.ok(/between engagements/.test(C.deltaRemark(0.2, "normal", "normal", 0)));
  assert.ok(/own counsel/.test(C.deltaRemark(0, "polarDay", "polarDay", 0)));
  assert.ok(/regime/.test(C.deltaRemark(4000, "normal", "polarNight", 0)));
});

/* ---- what is stored ------------------------------------------------------- */
test("storage key", () => assert.equal(C.KEY, "clive-daybook-v1"));
test("parseState accepts a good state and rejects junk", () => {
  const ok = { lat: 51.5, lon: -0.1, lastVisit: "2026-11-20", prevVisit: null, visits: 1 };
  assert.deepEqual(C.parseState(ok), ok);
  assert.deepEqual(C.parseState({ ...ok, prevVisit: "2026-11-01", visits: 4 }).prevVisit, "2026-11-01");
  for (const bad of [null, undefined, 3, "x", [], {}, { ...ok, lat: 91 }, { ...ok, lat: "51" }, { ...ok, lon: 181 }, { ...ok, lon: NaN },
    { ...ok, lastVisit: "2026-02-30" }, { ...ok, lastVisit: "yesterday" }, { ...ok, prevVisit: "nope" }, { ...ok, visits: 0 },
    { ...ok, visits: 1.5 }, { ...ok, visits: "2" }, { ...ok, visits: 2e9 }]) {
    assert.equal(C.parseState(bad), null, JSON.stringify(bad));
  }
});
test("parseState drops unknown fields (nothing but what we named is kept)", () => {
  const s = C.parseState({ lat: 1, lon: 2, lastVisit: "2026-11-20", prevVisit: null, visits: 1, tracker: "x" });
  assert.deepEqual(Object.keys(s).sort(), ["lastVisit", "lat", "lon", "prevVisit", "visits"]);
});
test("recordVisit: a new day counts, the same day does not, the previous date is kept", () => {
  let s = C.freshState(51.5, -0.1, "2026-11-20");
  assert.deepEqual(s, { lat: 51.5, lon: -0.1, lastVisit: "2026-11-20", prevVisit: null, visits: 1 });
  assert.equal(C.recordVisit(s, "2026-11-20"), s);
  s = C.recordVisit(s, "2026-11-23");
  assert.deepEqual(s, { lat: 51.5, lon: -0.1, lastVisit: "2026-11-23", prevVisit: "2026-11-20", visits: 2 });
  assert.equal(C.recordVisit(s, "2026-11-23").prevVisit, "2026-11-20", "reloading on the same day keeps the old previous visit");
  assert.equal(C.recordVisit(s, "2026-12-01").visits, 3);
});
test("daysBetween and date helpers cross month, year and leap boundaries", () => {
  assert.equal(C.daysBetween("2026-11-20", "2026-11-23"), 3);
  assert.equal(C.daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(C.daysBetween("2028-02-28", "2028-03-01"), 2);
  assert.equal(C.daysBetween("2026-11-23", "2026-11-20"), -3);
  assert.deepEqual(C.addDays(2026, 12, 31, 1), { y: 2027, m: 1, d: 1 });
  assert.deepEqual(C.addDays(2026, 3, 1, -1), { y: 2026, m: 2, d: 28 });
  assert.equal(C.dateKey(2026, 1, 5), "2026-01-05");
  assert.equal(C.parseKey("2026-13-01"), null);
});
test("daylight change between two visits, as the page computes it", () => {
  // London, last visit 2026-09-21, today 2026-11-28: the days have shortened by about 2h 45m
  const a = C.sunDay(2026, 9, 21, ...LONDON).lengthSec, b = C.sunDay(2026, 11, 28, ...LONDON).lengthSec;
  const dh = (b - a) / 3600;
  assert.ok(dh < -3.5 && dh > -4.5, "change " + dh + "h");
});

console.log("\n" + passed + " passed" + (process.exitCode ? ", with failures" : ""));
