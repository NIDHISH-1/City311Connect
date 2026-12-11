import {readRequests} from "./csv.js";
import {asOf, byBorough, daily, distinct, elapsedStats, prepare, qualityNotes, reviewGroups} from "./counts.js";
import {boroughChart, dayChart} from "./charts.js";

const byId = id => document.getElementById(id);
const numbers = new Intl.NumberFormat("en-US");
const asOfDates = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const pageSize = 12;
const borough = byId("borough");
const problem = byId("problem");
const reviewGroup = byId("review-group");
const reviewSort = byId("review-sort");
const upload = byId("upload");
let requests = [];
let currentPage = 0;
let loadVersion = 0;
let sortField = "createdStamp";
let sortDirection = -1;
const sortButtons = [...document.querySelectorAll("[data-sort]")];

function compareRows(left, right) {
  const a = left[sortField];
  const b = right[sortField];
  if (a === b) return left.id.localeCompare(right.id);
  if (a === null || a === "") return 1;
  if (b === null || b === "") return -1;
  const step = typeof a === "number" ? a - b : a.localeCompare(b);
  return step * sortDirection;
}

function updateSortLabels() {
  for (const button of sortButtons) {
    const header = button.closest("th");
    if (button.dataset.sort === sortField) {
      header.setAttribute("aria-sort", sortDirection === 1 ? "ascending" : "descending");
    } else {
      header.removeAttribute("aria-sort");
    }
  }
}

for (const button of sortButtons) {
  button.addEventListener("click", () => {
    const field = button.dataset.sort;
    if (field === sortField) {
      sortDirection *= -1;
    } else {
      sortField = field;
      sortDirection = 1;
    }
    updateSortLabels();
    newView();
  });
}

function selectOptions(select, values, placeholder) {
  select.replaceChildren(new Option(placeholder, ""));
  for (const value of values) select.add(new Option(value, value));
}

function hoursText(hours) {
  return Number.isFinite(hours) ? hours.toFixed(1) + " h" : "—";
}

function requestRow(request) {
  const row = document.createElement("tr");
  const cells = [
    request.id, request.created, request.problem, request.borough, request.agency,
    request.status, hoursText(request.elapsed),
  ];
  for (const value of cells) {
    const cell = document.createElement("td");
    cell.textContent = value || "—";
    row.append(cell);
  }
  return row;
}

function showTable(visible) {
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  currentPage = Math.max(0, Math.min(currentPage, pages - 1));
  const first = currentPage * pageSize;
  const rows = [...visible].sort(compareRows).slice(first, first + pageSize).map(requestRow);
  if (!rows.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "no-data";
    cell.textContent = "No requests to show.";
    row.append(cell);
    rows.push(row);
  }
  byId("requests").replaceChildren(...rows);
  byId("page-label").textContent = visible.length
    ? (first + 1) + "–" + Math.min(visible.length, first + pageSize) + " of " + numbers.format(visible.length)
    : "0 requests";
  byId("prev").disabled = currentPage === 0;
  byId("next").disabled = currentPage === pages - 1;
}

function daysText(hours) {
  return Number.isFinite(hours) ? (hours / 24).toFixed(1) + " d" : "—";
}

function sortReviewGroups(groups, key) {
  return [...groups].sort((a, b) => {
    if (key === "unresolved") {
      return b.unresolved - a.unresolved || b.share - a.share ||
        (b.oldestHours ?? -1) - (a.oldestHours ?? -1) || a.agency.localeCompare(b.agency);
    }
    if (key === "oldestHours") {
      return (b.oldestHours ?? -1) - (a.oldestHours ?? -1) || b.share - a.share ||
        b.unresolved - a.unresolved || a.agency.localeCompare(b.agency);
    }
    return b.share - a.share || (b.oldestHours ?? -1) - (a.oldestHours ?? -1) ||
      b.unresolved - a.unresolved || a.agency.localeCompare(b.agency);
  });
}

function showReviewFirst(boroughRows) {
  const groupBy = reviewGroup.value || "agency";
  const byProblem = groupBy === "agency-problem";
  const headers = byProblem
    ? ["Agency", "Problem", "Requests", "Unresolved", "% unresolved", "Oldest unresolved (days)", "Median age of unresolved (days)"]
    : ["Agency", "Requests", "Unresolved", "% unresolved", "Oldest unresolved (days)", "Median age of unresolved (days)"];

  const headRow = document.createElement("tr");
  for (const label of headers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    headRow.append(th);
  }
  byId("review-head").replaceChildren(headRow);

  const {groups, smallGroups} = reviewGroups(boroughRows, groupBy);
  const sorted = sortReviewGroups(groups, reviewSort.value);
  const bodyRows = sorted.map(group => {
    const tr = document.createElement("tr");
    const cells = byProblem
      ? [
          {text: group.agency || "—"},
          {text: group.problem || "—"},
          {text: numbers.format(group.total), num: true},
          {text: numbers.format(group.unresolved), num: true},
          {text: (group.share * 100).toFixed(1) + "%", num: true},
          {text: daysText(group.oldestHours), num: true},
          {text: daysText(group.medianAgeHours), num: true},
        ]
      : [
          {text: group.agency || "—"},
          {text: numbers.format(group.total), num: true},
          {text: numbers.format(group.unresolved), num: true},
          {text: (group.share * 100).toFixed(1) + "%", num: true},
          {text: daysText(group.oldestHours), num: true},
          {text: daysText(group.medianAgeHours), num: true},
        ];
    for (const item of cells) {
      const td = document.createElement("td");
      if (item.num) td.className = "num";
      td.textContent = item.text;
      tr.append(td);
    }
    return tr;
  });

  if (!bodyRows.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = headers.length;
    td.className = "no-data";
    td.textContent = "No groups with at least 20 requests to rank.";
    tr.append(td);
    bodyRows.push(tr);
  }
  byId("review-rows").replaceChildren(...bodyRows);

  const smallEl = byId("review-small");
  if (smallGroups > 0) {
    smallEl.hidden = false;
    smallEl.textContent = numbers.format(smallGroups) +
      (smallGroups === 1 ? " small group" : " small groups") + " (<20 requests) not ranked.";
  } else {
    smallEl.hidden = true;
    smallEl.textContent = "";
  }

  const caveatEl = byId("review-caveat");
  const dayCount = distinct(requests, "day").length;
  if (dayCount > 0) {
    caveatEl.hidden = false;
    caveatEl.textContent = "Based on the first requests of each of " + numbers.format(dayCount) +
      (dayCount === 1 ? " day" : " days") + "; not adjusted for population or full-day volume.";
  } else {
    caveatEl.hidden = true;
    caveatEl.textContent = "";
  }
}

function render() {
  const boroughRows = requests.filter(row => !borough.value || row.borough === borough.value);
  const visible = boroughRows.filter(row => !problem.value || row.problem === problem.value);
  byId("count").textContent = numbers.format(visible.length);
  const stats = elapsedStats(visible);
  byId("elapsed").textContent = stats ? hoursText(stats.median) : "—";
  byId("elapsed-meta").textContent = stats
    ? "p90 " + hoursText(stats.p90) + " · n = " + numbers.format(stats.n)
    : "";
  showReviewFirst(boroughRows);
  boroughChart(byId("borough-chart"), byBorough(visible));
  dayChart(byId("day-chart"), daily(visible));
  showTable(visible);
}

function showQualityNotes(rows) {
  const container = byId("quality-notes");
  const {blankClosed, badTimes, noBorough, statusMismatch, flatDays} = qualityNotes(rows);
  const items = [];
  if (blankClosed > 0) {
    items.push(numbers.format(blankClosed) + (blankClosed === 1 ? " request" : " requests") +
      " with a blank Closed Date");
  }
  if (badTimes > 0) {
    items.push(numbers.format(badTimes) + (badTimes === 1 ? " request" : " requests") +
      " that close before they were created");
  }
  if (noBorough > 0) {
    items.push(numbers.format(noBorough) + (noBorough === 1 ? " request" : " requests") +
      ' whose Borough is "Unspecified" or blank');
  }
  if (statusMismatch > 0) {
    items.push(numbers.format(statusMismatch) + (statusMismatch === 1 ? " request" : " requests") +
      " with a Status/Closed Date mismatch");
  }
  const nodes = [];
  if (items.length) {
    const list = document.createElement("ul");
    for (const text of items) {
      const li = document.createElement("li");
      li.textContent = text;
      list.append(li);
    }
    nodes.push(list);
  }
  if (flatDays) {
    const note = document.createElement("p");
    note.textContent = "Sample covers only the first requests of each day, so daily totals are not comparable.";
    nodes.push(note);
  }
  container.hidden = !nodes.length;
  container.replaceChildren(...nodes);
}

function showAsOf(rows) {
  const el = byId("as-of");
  const latest = asOf(rows);
  if (latest === null) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = "Status as of " + asOfDates.format(latest) + ". Unresolved = status not Closed, or no closed date.";
}

function showFile(text, title) {
  requests = prepare(readRequests(text));

  currentPage = 0;
  selectOptions(borough, distinct(requests, "borough"), "All boroughs");
  selectOptions(problem, distinct(requests, "problem"), "All problems");
  byId("source-name").textContent = title;
  byId("status").textContent = numbers.format(requests.length) + " requests loaded";
  showAsOf(requests);
  showQualityNotes(requests);
  render();
}

function newView() {
  currentPage = 0;
  render();
}

byId("filters").addEventListener("submit", event => event.preventDefault());
byId("filters").addEventListener("reset", event => {
  event.preventDefault();
  borough.value = "";
  problem.value = "";
  newView();
});
borough.addEventListener("change", newView);
problem.addEventListener("change", newView);
reviewGroup.addEventListener("change", () => showReviewFirst(
  requests.filter(row => !borough.value || row.borough === borough.value),
));
reviewSort.addEventListener("change", () => showReviewFirst(
  requests.filter(row => !borough.value || row.borough === borough.value),
));
byId("prev").addEventListener("click", () => { currentPage--; render(); });
byId("next").addEventListener("click", () => { currentPage++; render(); });

upload.addEventListener("change", async () => {
  const file = upload.files[0];
  if (!file) return;
  const version = ++loadVersion;
  upload.value = "";
  try {
    const text = await file.text();
    if (version === loadVersion) showFile(text, file.name);
  } catch (error) {
    if (version === loadVersion) {
      byId("status").textContent = "Could not load " + file.name + ": " + (error?.message || error);
    }
  }
});

async function openSample() {
  try {
    const response = await fetch("data/requests.csv");
    if (!response.ok) throw new Error("Could not open the sample CSV.");
    const text = await response.text();
    if (!loadVersion) showFile(text, "NYC Open Data · August request sample");
  } catch (error) {
    if (!loadVersion) byId("status").textContent = error.message + " Use Open CSV to choose a file.";
  }
}

render();
openSample();
