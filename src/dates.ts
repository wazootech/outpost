/** dateIn gives the calendar date of a moment in a time zone, as YYYY-MM-DD. */
export function dateIn(timeZone: string, moment: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** isTimeZone says whether a value names a time zone, such as `Asia/Tokyo`. */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** isDate says whether a value is a real calendar date written YYYY-MM-DD. */
export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && isoDate(time) === value;
}

/** addDays moves a YYYY-MM-DD date by a number of days. */
export function addDays(date: string, days: number): string {
  const time = new Date(`${date}T00:00:00Z`);
  return isoDate(time.setUTCDate(time.getUTCDate() + days));
}

/** weekStart gives the Monday of the week that a date is in. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

function isoDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}
