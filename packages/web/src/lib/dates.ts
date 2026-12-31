const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function parseIsoParts(iso: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return {
    y: Number(match[1]),
    m: Number(match[2]),
    d: Number(match[3]),
  };
}

export function formatTripDateRange(startDate: string, endDate: string): string {
  const s = parseIsoParts(startDate);
  const e = parseIsoParts(endDate);
  if (!s) return startDate;
  if (!e || startDate === endDate) {
    return `${MONTH_SHORT[s.m - 1]} ${s.d}, ${s.y}`;
  }
  if (s.y === e.y && s.m === e.m) {
    return `${MONTH_SHORT[s.m - 1]} ${s.d}–${e.d}, ${s.y}`;
  }
  if (s.y === e.y) {
    return `${MONTH_SHORT[s.m - 1]} ${s.d} – ${MONTH_SHORT[e.m - 1]} ${e.d}, ${s.y}`;
  }
  return `${MONTH_SHORT[s.m - 1]} ${s.d}, ${s.y} – ${MONTH_SHORT[e.m - 1]} ${e.d}, ${e.y}`;
}

export function formatTripDuration(startDate: string, endDate: string): string {
  const s = parseIsoParts(startDate);
  const e = parseIsoParts(endDate);
  if (!s || !e) return "";
  const startUtc = Date.UTC(s.y, s.m - 1, s.d);
  const endUtc = Date.UTC(e.y, e.m - 1, e.d);
  const days = Math.max(1, Math.round((endUtc - startUtc) / 86_400_000) + 1);
  return days === 1 ? "Day trip" : `${days} days`;
}

export function getYearFromIso(iso: string): string {
  return iso.slice(0, 4) || "Unknown";
}
