import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {readRequests} from "../csv.js";
import {asOf, byBorough, daily, distinct, elapsedStats, prepare, qualityNotes, reviewGroups} from "../counts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixturesDir = path.join(root, "tests", "fixtures");
const dayMs = 86400000;
let failures = 0;

function readFixture(name) {
  return fs.readFileSync(path.join(fixturesDir, name), "utf8");
}

function loadPrepared(name) {
  return prepare(readRequests(readFixture(name)));
}

function check(name, fn) {
  try {
    const summary = fn();
    console.log("PASS:", name, "-", summary);
  } catch (error) {
    failures++;
    console.error("FAIL:", name, "-", error.message);
  }
}

const sampleRows = prepare(readRequests(fs.readFileSync(path.join(root, "data", "requests.csv"), "utf8")));
const sampleAsOf = asOf(sampleRows);
const sampleUnresolved = sampleRows.filter(r => r.unresolved).length;
const sampleDays = daily(sampleRows);
const sampleQuality = qualityNotes(sampleRows);
const sampleReview = reviewGroups(sampleRows, "agency");
const sampleBoroughs = byBorough(sampleRows);
const sampleStats = elapsedStats(sampleRows);

check("iso-api.csv", () => {
  const rows = loadPrepared("iso-api.csv");
  assert.equal(rows.length, 8000);
  const unresolved = rows.filter(r => r.unresolved).length;
  assert.equal(unresolved, sampleUnresolved);
  const latest = asOf(rows);
  assert.equal(latest, sampleAsOf);
  const review = reviewGroups(rows, "agency");
  assert.deepEqual(review, sampleReview);
  return `rows=${rows.length}, unresolved=${unresolved}, asOf=${new Date(latest).toISOString()}, groups=${review.groups.length}`;
});

check("shifted-35d.csv", () => {
  const rows = loadPrepared("shifted-35d.csv");
  assert.equal(rows.length, 8000);
  const unresolved = rows.filter(r => r.unresolved).length;
  assert.equal(unresolved, sampleUnresolved);
  const latest = asOf(rows);
  assert.equal(latest, sampleAsOf + 35 * dayMs);
  assert.equal(rows.filter(r => !r.day).length, 0);
  const days = daily(rows);
  assert.equal(days.length, 4);
  const expectedDays = sampleDays.map(([day, count]) => [
    new Date(Date.parse(day + "T00:00:00Z") + 35 * dayMs).toISOString().slice(0, 10),
    count,
  ]);
  assert.deepEqual(days, expectedDays);
  return `rows=${rows.length}, unresolved=${unresolved}, asOf=${new Date(latest).toISOString().slice(0, 10)}, days=${days.map(d => d[0]).join(",")}`;
});

check("blank-closed-extra.csv", () => {
  const rows = loadPrepared("blank-closed-extra.csv");
  const quality = qualityNotes(rows);
  const unresolved = rows.filter(r => r.unresolved).length;
  assert.equal(quality.blankClosed, sampleQuality.blankClosed + 50);
  assert.equal(unresolved, sampleUnresolved + 50);
  return `rows=${rows.length}, blankClosed=${quality.blankClosed} (+50), unresolved=${unresolved} (+50)`;
});

check("reordered-extra-cols.csv", () => {
  const rows = loadPrepared("reordered-extra-cols.csv");
  assert.equal(rows.length, sampleRows.length);
  const boroughs = byBorough(rows);
  assert.deepEqual(boroughs, sampleBoroughs);
  assert.ok(distinct(rows, "borough").every(b => b === b.toUpperCase()));
  assert.deepEqual(reviewGroups(rows, "agency"), sampleReview);
  return `rows=${rows.length}, boroughs=${boroughs.length}, allUppercase=true`;
});

check("quoted-fields.csv", () => {
  const rows = loadPrepared("quoted-fields.csv");
  assert.equal(rows.length, 8000);
  const expected = new Map([
    [0, "Noise, Street/Sidewalk"],
    [10, 'Broken "Park" Bench'],
    [20, "Blocked\nDriveway"],
    [30, 'Water, "Main" Leak'],
    [40, 'Tree, "Fallen"\nBranch'],
  ]);
  for (const [idx, value] of expected) {
    assert.equal(rows[idx].problem, value);
  }
  return `rows=${rows.length}, verifiedQuoted=${expected.size}`;
});

check("missing-agency.csv", () => {
  let caught = null;
  try {
    readRequests(readFixture("missing-agency.csv"));
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, "expected readRequests to throw");
  assert.match(caught.message, /\bagency\b/i);
  return `error="${caught.message}"`;
});

check("bom-lf.csv", () => {
  const rows = loadPrepared("bom-lf.csv");
  assert.equal(rows.length, sampleRows.length);
  assert.equal(asOf(rows), sampleAsOf);
  assert.deepEqual(qualityNotes(rows), sampleQuality);
  assert.deepEqual(reviewGroups(rows, "agency"), sampleReview);
  assert.deepEqual(elapsedStats(rows), sampleStats);
  return `rows=${rows.length}, asOf=${new Date(asOf(rows)).toISOString().slice(0, 10)}, matchesSample=true`;
});

check("header-only.csv and empty.csv", () => {
  const headerRows = prepare(readRequests(readFixture("header-only.csv")));
  assert.deepEqual(headerRows, []);
  assert.equal(asOf(headerRows), null);
  const q = qualityNotes(headerRows);
  assert.deepEqual(q, {blankClosed: 0, badTimes: 0, noBorough: 0, statusMismatch: 0, flatDays: false});
  const r = reviewGroups(headerRows, "agency");
  assert.deepEqual(r, {groups: [], smallGroups: 0});

  let caught = null;
  try {
    readRequests(readFixture("empty.csv"));
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, "expected empty.csv to throw");
  assert.match(caught.message, /empty/i);
  return `headerOnlyRows=0, emptyError="${caught.message}"`;
});

if (failures > 0) {
  console.error(failures + " fixture check(s) failed.");
  process.exit(1);
}
console.log("All fixture checks passed.");
