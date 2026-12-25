import { addDays, isDate, weekStart } from "./dates.ts";

/** Range is a run of days. Both ends count. */
export interface Range {
  from: string;
  to: string;
}

/** PERIODS are the ready-made ranges. */
export const PERIODS = ["today", "week", "month", "all"] as const;

/** Period names a ready-made range. */
export type Period = (typeof PERIODS)[number];

/** DAWN is before any entry, so a range from here holds all of them. */
const DAWN = "2000-01-01";

/** periodRange gives the days of a ready-made range, up to today. */
export function periodRange(period: Period, today: string): Range {
  const from = {
    today,
    week: weekStart(today),
    month: `${today.slice(0, 8)}01`,
    all: DAWN,
  }[period];
  return { from, to: today };
}

/**
 * parseRange reads a range from an address such as `?period=month` or
 * `?from=2026-01-01&to=2026-01-31`. Without any it is this week. It throws when
 * the address makes no sense.
 */
export function parseRange(query: URLSearchParams, today: string): Range {
  const from = query.get("from");
  const to = query.get("to");
  const period = parsePeriod(query);
  if (period) return periodRange(period, today);
  const range = { from: from ?? DAWN, to: to ?? today };
  if (!isDate(range.from) || !isDate(range.to)) {
    throw new RangeError("from and to must be dates, such as 2026-01-31");
  }
  if (range.from > range.to) throw new RangeError("from must not be after to");
  return range;
}

/**
 * parsePeriod reads which ready-made range an address asks for. It gives null
 * when the address has its own dates.
 */
export function parsePeriod(query: URLSearchParams): Period | null {
  if (query.has("from") || query.has("to")) return null;
  const name = query.get("period") ?? "week";
  const period = PERIODS.find((known) => known === name);
  if (!period) throw new RangeError(`period must be ${PERIODS.join(", ")}`);
  return period;
}

/** daysIn lists every day of a range. */
export function daysIn({ from, to }: Range): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}
