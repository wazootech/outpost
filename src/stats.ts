import { addDays, weekStart } from "./dates.ts";
import type { Range } from "./range.ts";
import { daysIn } from "./range.ts";

/** GOAL_DAYS is how many goal days make a week count toward a streak. */
export const GOAL_DAYS = 5;

/** PointsByDay holds a player's points on each day that has any. */
export type PointsByDay = Map<string, number>;

/** Trend shows whether a player is improving. */
export interface Trend {
  /** Points on each of the last 14 full days, oldest first. */
  days: number[];
  /**
   * Points in the last 7 full days, minus those in the 7 days before. Null when
   * the player's entries don't go back 14 days.
   */
  change: number | null;
}

/** pointsIn adds up the points of a range. */
export function pointsIn(points: PointsByDay, { from, to }: Range): number {
  return sum(
    [...points]
      .filter(([date]) => date >= from && date <= to)
      .map(([, dayPoints]) => dayPoints),
  );
}

/**
 * trendOf works out a player's trend. Today is left out, because it isn't over
 * and would always look like a drop.
 */
export function trendOf(points: PointsByDay, today: string): Trend {
  const from = addDays(today, -14);
  const range = { from, to: addDays(today, -1) };
  const days = daysIn(range).map((day) => points.get(day) ?? 0);
  const covered = [...points.keys()].some((date) => date <= from);
  const change = sum(days.slice(7)) - sum(days.slice(0, 7));
  return { days, change: covered ? change : null };
}

/**
 * streakOf counts the weeks in a row that have enough goal days, back from the
 * current one. The current week adds to the streak once it has enough, and
 * never breaks it, because it isn't over.
 */
export function streakOf(
  points: PointsByDay,
  dailyGoal: number,
  today: string,
): number {
  const goalDays = new Map<string, number>();
  for (const [date, dayPoints] of points) {
    if (dayPoints < dailyGoal) continue;
    const monday = weekStart(date);
    goalDays.set(monday, (goalDays.get(monday) ?? 0) + 1);
  }
  const counts = (monday: string) => (goalDays.get(monday) ?? 0) >= GOAL_DAYS;
  let monday = weekStart(today);
  let weeks = counts(monday) ? 1 : 0;
  monday = addDays(monday, -7);
  while (counts(monday)) {
    weeks += 1;
    monday = addDays(monday, -7);
  }
  return weeks;
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}
