import { expect, test } from "bun:test";
import type { BoardPlayer } from "../src/board.ts";
import { progressChart } from "../src/web/chart.ts";
import { html } from "../src/web/html.ts";
import { colorOf, sparkline } from "../src/web/marks.ts";
import { daysIn } from "../src/range.ts";

const player = (joined: number, daily: number[] = []): BoardPlayer => ({
  id: joined,
  name: `P${joined}`,
  x: null,
  joined,
  points: 0,
  daily,
  actions: {},
  streak: 0,
  trend: { days: [], change: null },
});

test("markup in a value is escaped, also inside an attribute", () => {
  const value = `"><script>&`;
  expect(html`<a title="${value}">${[value, null, false, 0]}</a>`.markup).toBe(
    '<a title="&quot;&gt;&lt;script&gt;&amp;">&quot;&gt;&lt;script&gt;&amp;0</a>',
  );
});

test("the first 8 players have their own color, and later ones are gray", () => {
  const colors = Array.from({ length: 10 }, (_, n) => colorOf(player(n)));
  expect(new Set(colors.slice(0, 8)).size).toBe(8);
  expect(colors[8]).toBe(colors[9]);
  expect(colors.slice(0, 8)).not.toContain(colors[8]);
});

test("a week on the chart adds up its days", () => {
  const range = { from: "2026-01-01", to: "2026-03-11" };
  const days = daysIn(range);
  const daily = days.map((_, index) => (index < 7 ? 2 : 0));
  const board = { range, days, players: [player(0, daily)] };
  const values = progressChart(board)?.markup.match(/class="value"[^>]*>\d+/g);
  expect(values).toHaveLength(10);
  expect(values?.map((text) => text.split(">")[1])).toEqual([
    "14",
    ...Array(9).fill("0"),
  ]);
});

test("a sparkline says its numbers, for people who can't see it", () => {
  expect(sparkline([0, 4]).markup).toContain("last 2 full days: 0, 4");
});
