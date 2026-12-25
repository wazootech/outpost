import type { Board } from "../board.ts";
import { type Bucket, chartDay, PLOT, WIDTH, HEIGHT } from "./chart-day.ts";
import { type Html, html } from "./html.ts";
import { colorOf, round, shortDate } from "./marks.ts";

/** WEEKLY is from how many days on a chart shows weeks instead of days. */
const WEEKLY = 63;

/** progressChart draws every player's points over time, on one scale. */
export function progressChart(board: Board): Html | null {
  const buckets = bucketsOf(board);
  if (buckets.length < 2 || board.players.length === 0) return null;
  const top = niceTop(Math.max(...buckets.flatMap(({ points }) => points)));
  const step = (PLOT.right - PLOT.left) / (buckets.length - 1);
  const x = (index: number) => round(PLOT.left + index * step);
  const y = (points: number) =>
    round(PLOT.bottom - (points / top) * (PLOT.bottom - PLOT.top));
  const every = Math.ceil(buckets.length / 7);
  const unit = board.days.length >= WEEKLY ? "week" : "day";
  return html`<section>
    <h2>Points per ${unit}</h2>
    <div class="legend">
      ${board.players.map(
        (player) =>
          html`<span
            ><i class="key" style="background:${colorOf(player)}"></i
            >${player.name}</span
          >`,
      )}
    </div>
    <div class="wide">
      <svg
        class="chart"
        viewBox="0 0 ${WIDTH} ${HEIGHT}"
        role="img"
        aria-label="Points per ${unit} for each player. The table below has the same numbers."
      >
        ${[0, top / 2, top].map(
          (points) =>
            html`<line
                class="grid"
                x1="${PLOT.left}"
                x2="${PLOT.right}"
                y1="${y(points)}"
                y2="${y(points)}"
              /><text
                x="${PLOT.left - 8}"
                y="${y(points) + 4}"
                text-anchor="end"
              >
                ${points}
              </text>`,
        )}
        ${buckets.map(
          ({ label }, index) =>
            index % every === 0 &&
            html`<text
              x="${x(index)}"
              y="${PLOT.bottom + 20}"
              text-anchor="middle"
            >
              ${label}
            </text>`,
        )}
        ${board.players.map(
          (player, who) =>
            html`<polyline
              class="line"
              stroke="${colorOf(player)}"
              points="${buckets
                .map(
                  ({ points }, index) => `${x(index)},${y(points[who] ?? 0)}`,
                )
                .join(" ")}"
            />`,
        )}
        ${buckets.map((bucket, index) => chartDay(board, bucket, x(index), step, y))}
      </svg>
    </div>
  </section>`;
}

/** bucketsOf gives each day, or each week when there are many days. */
function bucketsOf({ days, players }: Board): Bucket[] {
  const size = days.length >= WEEKLY ? 7 : 1;
  const starts = days.filter((_, index) => index % size === 0);
  return starts.map((date, week) => ({
    label: shortDate(date),
    points: players.map(({ daily }) =>
      daily
        .slice(week * size, (week + 1) * size)
        .reduce((total, points) => total + points, 0),
    ),
  }));
}

/** niceTop gives a round, even number for the top of the scale. */
function niceTop(most: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
  const top = [1, 2, 4, 6, 8, 10].find((times) => times * size >= most) ?? 10;
  return Math.max(top * size, 2);
}
