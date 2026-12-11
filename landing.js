import {readRequests} from "./csv.js";
import {asOf, elapsedStats, prepare, reviewGroups} from "./counts.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const numbers = new Intl.NumberFormat("en-US");
const asOfFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const shortAsOfFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", timeZone: "UTC",
});
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Stylized NYC borough marker positions (illustrative layout; sample extract has no lat/lng)
const MARKERS = [
  {id: "m1",  x: 295, y: 118, borough: "MANHATTAN",     agency: "NYPD",  category: "Noise - Residential",      status: "cyan",  statusText: "General request · Closed"},
  {id: "m2",  x: 274, y: 185, borough: "MANHATTAN",     agency: "TLC",   category: "For Hire Vehicle Complaint", status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m3",  x: 254, y: 245, borough: "MANHATTAN",     agency: "HPD",   category: "Heat/Hot Water",           status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m4",  x: 234, y: 304, borough: "MANHATTAN",     agency: "DOT",   category: "Traffic Signal Condition", status: "green", statusText: "Resolved · Closed"},

  {id: "m5",  x: 352, y: 84,  borough: "BRONX",         agency: "NYPD",  category: "Noise - Street/Sidewalk",  status: "green", statusText: "Resolved · Closed"},
  {id: "m6",  x: 418, y: 76,  borough: "BRONX",         agency: "DSNY",  category: "Collection / Sanitation",  status: "cyan",  statusText: "General request · Closed"},
  {id: "m7",  x: 436, y: 128, borough: "BRONX",         agency: "HPD",   category: "Plumbing / Leaks",         status: "amber", statusText: "Attention needed · Unresolved"},

  {id: "m8",  x: 358, y: 214, borough: "QUEENS",        agency: "DPR",   category: "Overgrown Tree/Branches",  status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m9",  x: 425, y: 206, borough: "QUEENS",        agency: "NYPD",  category: "Illegal Parking",          status: "cyan",  statusText: "General request · Closed"},
  {id: "m10", x: 498, y: 232, borough: "QUEENS",        agency: "DOB",   category: "Building/Use",             status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m11", x: 452, y: 296, borough: "QUEENS",        agency: "DEP",   category: "Water System",             status: "green", statusText: "Resolved · Closed"},
  {id: "m12", x: 526, y: 286, borough: "QUEENS",        agency: "DOT",   category: "Street Light Condition",   status: "cyan",  statusText: "General request · Closed"},

  {id: "m13", x: 282, y: 342, borough: "BROOKLYN",      agency: "NYPD",  category: "Blocked Driveway",         status: "cyan",  statusText: "General request · Closed"},
  {id: "m14", x: 338, y: 348, borough: "BROOKLYN",      agency: "DPR",   category: "Damaged Tree",             status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m15", x: 362, y: 404, borough: "BROOKLYN",      agency: "NYPD",  category: "Noise - Commercial",       status: "green", statusText: "Resolved · Closed"},
  {id: "m16", x: 296, y: 424, borough: "BROOKLYN",      agency: "DEP",   category: "Sewer",                    status: "cyan",  statusText: "General request · Closed"},

  {id: "m17", x: 114, y: 434, borough: "STATEN ISLAND", agency: "DPR",   category: "Overgrown Tree/Branches",  status: "amber", statusText: "Attention needed · Unresolved"},
  {id: "m18", x: 152, y: 456, borough: "STATEN ISLAND", agency: "DSNY",  category: "Missed Collection",        status: "green", statusText: "Resolved · Closed"},
  {id: "m19", x: 108, y: 492, borough: "STATEN ISLAND", agency: "NYPD",  category: "Illegal Parking",          status: "cyan",  statusText: "General request · Closed"},
];

const CONNECTIONS = [
  ["m4", "m13", 18],
  ["m2", "m8", -16],
  ["m1", "m5", -12],
  ["m8", "m10", -14],
  ["m13", "m14", 10],
  ["m14", "m11", -12],
  ["m16", "m18", 24],
  ["m3", "m4", -8],
  ["m5", "m7", 10],
  ["m10", "m12", 12],
];

const PULSE_SIGNALS = [
  "Signal check · TLC 76.9% unresolved in sample",
  "Signal check · DPR 33.8% unresolved in sample",
  "Signal check · Aug 30 early-morning noise spike (5.8x)",
  "Signal check · Queens & Brooklyn top sample volume",
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function initNav() {
  const nav = document.getElementById("site-nav");
  if (!nav) return;
  const toggle = document.getElementById("nav-toggle");
  const links = document.getElementById("nav-links");

  const onScroll = () => {
    nav.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, {passive: true});

  if (toggle && links) {
    const closeMenu = () => {
      links.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    };
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    for (const anchor of links.querySelectorAll("a")) {
      anchor.addEventListener("click", closeMenu);
    }
    window.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMenu();
    });
  }
}

function curvedPath(a, b, bend) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx - (dy / len) * bend;
  const cy = my + (dx / len) * bend;
  return `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
}

export function initCityMap() {
  const markerMap = new Map(MARKERS.map(m => [m.id, m]));
  const connLayer = document.getElementById("map-connections");
  const particleLayer = document.getElementById("map-particles");
  const markerLayer = document.getElementById("map-markers");
  const tooltip = document.getElementById("map-tooltip");
  const tipStatus = document.getElementById("tooltip-status");
  const tipTitle = document.getElementById("tooltip-title");
  const tipMeta = document.getElementById("tooltip-meta");
  const viewport = document.getElementById("map-viewport");
  const activityEl = document.getElementById("activity-pulse");
  const boroughShapes = new Map(
    [...document.querySelectorAll(".borough-shape")].map(el => [el.dataset.borough, el]),
  );

  if (!connLayer || !markerLayer || !particleLayer) return;

  const pathEntries = [];
  CONNECTIONS.forEach(([fromId, toId, bend], idx) => {
    const from = markerMap.get(fromId);
    const to = markerMap.get(toId);
    if (!from || !to) return;
    const path = svgEl("path", {
      class: "conn-line",
      d: curvedPath(from, to, bend),
    });
    path.style.animationDelay = `${0.4 + idx * 0.14}s`;
    connLayer.appendChild(path);

    if (!reducedMotion) {
      const dot = svgEl("circle", {
        class: "conn-particle",
        r: idx % 2 === 0 ? "2.4" : "1.9",
        cx: from.x,
        cy: from.y,
        opacity: "0.9",
      });
      particleLayer.appendChild(dot);
      pathEntries.push({
        path,
        dot,
        speed: 0.18 + (idx % 4) * 0.055,
        offset: (idx * 0.23) % 1,
      });
    }
  });

  let activeMarker = null;
  const showTooltip = (marker, group) => {
    if (!tooltip || !viewport) return;
    if (activeMarker) activeMarker.classList.remove("is-selected");
    activeMarker = group;
    group.classList.add("is-selected");

    for (const [name, shape] of boroughShapes.entries()) {
      shape.classList.toggle("is-active", name === marker.borough);
    }

    tipStatus.textContent = marker.statusText;
    tipStatus.className = "tooltip-status status-" + marker.status;
    tipTitle.textContent = marker.category;
    tipMeta.textContent = `${marker.borough} · ${marker.agency} (simulated position)`;

    const leftPct = Math.max(20, Math.min(80, (marker.x / 640) * 100));
    const topPct = Math.max(8, Math.min(88, (marker.y / 560) * 100));
    const flipBelow = marker.y < 145;
    tooltip.style.left = leftPct + "%";
    tooltip.style.top = topPct + "%";
    tooltip.style.transform = flipBelow
      ? "translate(-50%, 16px)"
      : "translate(-50%, calc(-100% - 14px))";
    tooltip.hidden = false;
  };

  const hideTooltip = () => {
    if (!tooltip) return;
    tooltip.hidden = true;
    if (activeMarker) {
      activeMarker.classList.remove("is-selected");
      activeMarker = null;
    }
    for (const shape of boroughShapes.values()) {
      shape.classList.remove("is-active");
    }
  };

  MARKERS.forEach((marker, idx) => {
    const group = svgEl("g", {
      class: `marker-group marker-${marker.status}`,
      tabindex: "0",
      role: "button",
      "aria-label": `${marker.category} in ${marker.borough} (${marker.agency}), ${marker.statusText}`,
    });
    group.style.animationDelay = `${0.35 + idx * 0.07}s`;

    const hit = svgEl("circle", {class: "marker-hit", cx: marker.x, cy: marker.y, r: 15});
    const halo = svgEl("circle", {
      class: "marker-halo",
      cx: marker.x,
      cy: marker.y,
      r: marker.status === "amber" ? 9.5 : 8,
    });
    halo.style.animationDelay = `${(idx % 5) * 0.45}s`;

    group.appendChild(hit);
    group.appendChild(halo);

    if (marker.status === "amber" || idx % 3 === 0) {
      const ripple = svgEl("circle", {
        class: "marker-ripple",
        cx: marker.x,
        cy: marker.y,
        r: marker.status === "amber" ? 6 : 5,
      });
      ripple.style.animationDelay = `${(idx % 6) * 0.55}s`;
      group.appendChild(ripple);
    }

    const core = svgEl("circle", {
      class: "marker-core",
      cx: marker.x,
      cy: marker.y,
      r: marker.status === "amber" ? 5.2 : 4.2,
    });
    group.appendChild(core);

    group.addEventListener("mouseenter", () => showTooltip(marker, group));
    group.addEventListener("focus", () => showTooltip(marker, group));
    group.addEventListener("mouseleave", hideTooltip);
    group.addEventListener("blur", hideTooltip);
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        showTooltip(marker, group);
      }
    });

    markerLayer.appendChild(group);
  });

  if (viewport) {
    viewport.addEventListener("mouseleave", hideTooltip);
  }

  if (!reducedMotion && pathEntries.length) {
    let startTime = null;
    const lengths = pathEntries.map(entry => entry.path.getTotalLength());
    const tick = now => {
      if (startTime === null) startTime = now;
      const elapsedSec = (now - startTime) / 1000;
      for (let i = 0; i < pathEntries.length; i++) {
        const entry = pathEntries[i];
        const t = (entry.offset + elapsedSec * entry.speed) % 1;
        const pt = entry.path.getPointAtLength(t * lengths[i]);
        entry.dot.setAttribute("cx", pt.x.toFixed(1));
        entry.dot.setAttribute("cy", pt.y.toFixed(1));
      }
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  }

  if (activityEl) {
    let signalIndex = 0;
    window.setInterval(() => {
      signalIndex = (signalIndex + 1) % PULSE_SIGNALS.length;
      activityEl.textContent = PULSE_SIGNALS[signalIndex];
    }, 4200);
  }
}

function initParallax() {
  if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
  const stage = document.getElementById("hero-stage");
  const hero = document.getElementById("hero");
  if (!stage || !hero) return;

  hero.addEventListener("pointermove", event => {
    const rect = hero.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    stage.style.setProperty("--px", (nx * 14).toFixed(2) + "px");
    stage.style.setProperty("--py", (ny * 10).toFixed(2) + "px");
  });

  hero.addEventListener("pointerleave", () => {
    stage.style.setProperty("--px", "0px");
    stage.style.setProperty("--py", "0px");
  });
}

function initScrollReveals() {
  const els = [...document.querySelectorAll(".reveal-on-scroll")];
  if (!els.length) return;
  if (reducedMotion || !("IntersectionObserver" in window)) {
    els.forEach(el => el.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }
  }, {threshold: 0.04, rootMargin: "0px 0px 140px 0px"});
  els.forEach(el => observer.observe(el));
}

export async function hydrateSampleStats() {
  try {
    const res = await fetch("data/requests.csv");
    if (!res.ok) return;
    const text = await res.text();
    const rows = prepare(readRequests(text));
    if (!rows.length) return;

    const total = rows.length;
    const openCount = rows.filter(r => r.unresolved).length;
    const resolvedCount = total - openCount;
    const latest = asOf(rows);
    const stats = elapsedStats(rows);
    const review = reviewGroups(rows, "agency");
    const totalAgencies = review.groups.length + review.smallGroups;
    const topPriority = review.groups[0];

    const byTotal = [...review.groups].sort((a, b) => b.total - a.total);
    const first = byTotal[0];
    const second = byTotal[1];

    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    set("stat-total", numbers.format(total));
    set("stat-open", numbers.format(openCount));
    set(
      "stat-open-note",
      `${((openCount / total) * 100).toFixed(1)}% unresolved` +
      (latest !== null ? ` · Sample as of ${shortAsOfFormatter.format(latest)}` : ""),
    );
    set("stat-resolved", numbers.format(resolvedCount));
    if (stats) {
      set(
        "stat-resolved-note",
        `${((resolvedCount / total) * 100).toFixed(1)}% closed · ${stats.median.toFixed(1)} h median`,
      );
    }
    set("stat-agencies", `${numbers.format(totalAgencies)} agencies`);
    if (first && second && topPriority) {
      set(
        "stat-agencies-note",
        `${first.agency} ${numbers.format(first.total)} · ${second.agency} ${numbers.format(second.total)} · Top priority ${topPriority.agency}`,
      );
    }
    if (latest !== null) {
      set("about-asof", asOfFormatter.format(latest));
    }
  } catch {
    // Keep pre-rendered verified sample statistics if fetch is unavailable.
  }
}

if (document.getElementById("hero")) {
  initNav();
  initCityMap();
  initParallax();
  initScrollReveals();
  hydrateSampleStats();
}
