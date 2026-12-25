import { expect, test } from "bun:test";
import { addDays } from "../src/dates.ts";
import { pointsIn, streakOf, trendOf } from "../src/stats.ts";

/** MONDAY starts the week that the tests treat as the current one. */
const MONDAY = "2026-01-26";

/** goalDays gives 10 points on each of the first days of a week. */
function goalDays(monday: string, days: number): [string, number][] {
  return Array.from({ length: days }, (_, day) => [addDays(monday, day), 10]);
}

test("points count both ends of the range", () => {
  const points = new Map([
    ["2026-01-01", 1],
    ["2026-01-02", 2],
    ["2026-01-03", 4],
    ["2026-01-04", 8],
  ]);
  expect(pointsIn(points, { from: "2026-01-02", to: "2026-01-03" })).toBe(6);
});

test("the trend compares the last 7 full days with the 7 before", () => {
  const points = new Map([
    ["2025-12-31", 1000],
    ["2026-01-01", 10],
    ["2026-01-07", 4],
    ["2026-01-08", 20],
    ["2026-01-14", 5],
    ["2026-01-15", 999],
  ]);
  const { days, change } = trendOf(points, "2026-01-15");
  expect(change).toBe(11);
  expect(days).toEqual([10, 0, 0, 0, 0, 0, 4, 20, 0, 0, 0, 0, 0, 5]);
});

test("there is no change to show until entries cover 14 days", () => {
  const change = (date: string) =>
    trendOf(new Map([[date, 5]]), "2026-01-15").change;
  expect(change("2026-01-02")).toBeNull();
  expect(change("2026-01-01")).toBe(-5);
});

test("a streak counts weeks in a row with 5 goal days", () => {
  const last = addDays(MONDAY, -7);
  const before = addDays(MONDAY, -14);
  const streak = (days: [string, number][], today = addDays(MONDAY, 6)) =>
    streakOf(new Map(days), 10, today);
  const two = [...goalDays(before, 5), ...goalDays(last, 7)];
  expect(streak(two)).toBe(2);
  expect(streak([...two, ...goalDays(MONDAY, 4)])).toBe(2);
  expect(streak([...two, ...goalDays(MONDAY, 5)])).toBe(3);
  expect(streak([...goalDays(before, 5), ...goalDays(last, 4)])).toBe(0);
  expect(streakOf(new Map(two), 11, MONDAY)).toBe(0);
});
