const hour = 3600000;

function clock(year, month, day, hours, minutes, seconds) {
  const value = new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
  if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 ||
      value.getUTCDate() !== day || hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  return value.getTime();
}

function timestamp(text) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/.exec(text);
  if (iso) return clock(...iso.slice(1).map(part => Number(part || 0)));

  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AP]M))?)?$/i.exec(text);
  if (!parts) return null;
  const [, month, day, year, h, m, s, period] = parts;
  let hours = Number(h || 0);
  if (period) {
    if (hours < 1 || hours > 12) return null;
    hours = hours % 12 + (period.toUpperCase() === "PM" ? 12 : 0);
  }
  return clock(Number(year), Number(month), Number(day), hours, Number(m || 0), Number(s || 0));
}

export function asOf(rows) {
  let latest = null;
  for (const row of rows) {
    if (Number.isFinite(row.createdStamp) && (latest === null || row.createdStamp > latest)) {
      latest = row.createdStamp;
    }
    if (Number.isFinite(row.closedStamp) && (latest === null || row.closedStamp > latest)) {
      latest = row.closedStamp;
    }
  }
  return latest;
}

export function prepare(rows) {
  const prepared = rows.map(row => {
    const start = timestamp(row.created);
    const end = timestamp(row.closed);
    const closedStatus = row.status.trim().toLowerCase() === "closed";
    const hasClosedText = Boolean(row.closed.trim());
    const badTimes = start !== null && end !== null && end < start;
    const elapsed = start === null || end === null || badTimes ? null : (end - start) / hour;
    const unresolved = !closedStatus || end === null;
    const statusMismatch = (!closedStatus && hasClosedText) || (closedStatus && !hasClosedText);
    return {
      ...row,
      borough: row.borough.toUpperCase(),
      createdStamp: start,
      closedStamp: end,
      day: start === null ? "" : new Date(start).toISOString().slice(0, 10),
      elapsed,
      unresolved,
      ...(badTimes ? {badTimes: true} : {}),
      ...(statusMismatch ? {statusMismatch: true} : {}),
    };
  });
  const latest = asOf(prepared);
  return prepared.map(row => ({
    ...row,
    ageHours: row.unresolved && latest !== null && row.createdStamp !== null && latest >= row.createdStamp
      ? (latest - row.createdStamp) / hour
      : null,
  }));
}

export function distinct(rows, field) {
  return [...new Set(rows.map(row => row[field]).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
}

function countBy(rows, field) {
  const counts = new Map();
  for (const row of rows) {
    const value = row[field];
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()];
}

export function daily(rows) {
  return countBy(rows, "day").sort(([left], [right]) => left.localeCompare(right));
}

export function byBorough(rows) {
  return countBy(rows, "borough").sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function quantile(sorted, q) {
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1] ?? sorted[base];
  return sorted[base] + rest * (next - sorted[base]);
}

export function elapsedStats(rows) {
  const times = rows.map(row => row.elapsed).filter(Number.isFinite).sort((a, b) => a - b);
  if (!times.length) return null;
  return {
    median: quantile(times, 0.5),
    p90: quantile(times, 0.9),
    n: times.length,
  };
}

export function qualityNotes(rows) {
  const blankClosed = rows.filter(row => !row.closed).length;
  const badTimes = rows.filter(row => row.badTimes).length;
  const noBorough = rows.filter(row => !row.borough || row.borough.toUpperCase() === "UNSPECIFIED").length;
  const statusMismatch = rows.filter(row => row.statusMismatch).length;
  const days = daily(rows);
  const flatDays = days.length > 1 && days.every(([, count]) => count === days[0][1]);
  return {blankClosed, badTimes, noBorough, statusMismatch, flatDays};
}
