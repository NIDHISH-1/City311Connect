import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {readRequests} from "../csv.js";
import {focusRows, prepare, reviewGroups} from "../counts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const text = fs.readFileSync(path.join(root, "data", "requests.csv"), "utf8");
const rows = prepare(readRequests(text));

const dprRows = focusRows(rows, {}, {agency: "DPR", problem: null});
const tlcRows = focusRows(rows, {}, {agency: "TLC", problem: null});
console.log("focus DPR (no borough):", dprRows.length);
console.log("focus TLC (no borough):", tlcRows.length);

assert.equal(dprRows.length, 94);
assert.equal(tlcRows.length, 50);
assert.ok(dprRows.every(r => r.unresolved && r.agency === "DPR"));
assert.ok(tlcRows.every(r => r.unresolved && r.agency === "TLC"));

const queensRows = rows.filter(r => r.borough === "QUEENS");
const queensReview = reviewGroups(queensRows, "agency");
console.log("QUEENS ranked agencies:", queensReview.groups.length);
for (const group of queensReview.groups) {
  const focused = focusRows(rows, {borough: "QUEENS"}, {agency: group.agency, problem: null});
  assert.equal(
    focused.length,
    group.unresolved,
    `QUEENS ${group.agency}: expected ${group.unresolved}, got ${focused.length}`,
  );
  assert.ok(focused.every(r => r.unresolved === true && r.borough === "QUEENS" && r.agency === group.agency));
}

const unFiltered = focusRows(rows, {}, null);
assert.equal(unFiltered.length, rows.length);
const problemFiltered = focusRows(rows, {borough: "BROOKLYN", problem: "Noise - Residential"}, null);
const expectedFiltered = rows.filter(r => r.borough === "BROOKLYN" && r.problem === "Noise - Residential");
assert.deepEqual(problemFiltered, expectedFiltered);

console.log("PART 1 TRACEABILITY PASSED");
