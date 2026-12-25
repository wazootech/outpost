import type { Board, BoardPlayer } from "../board.ts";
import { type Html, html } from "./html.ts";

const WIDTH = 900;
const HEIGHT = 300;
const PLOT = { left: 40, right: 872, top: 12, bottom: 270 };
const ROW = 18;
const TIP_WIDTH = 190;

/** WEEKLY is from how many days on a chart shows weeks instead of days. */
const WEEKLY = 63;

/** Bucket is one point in time on the chart. */
interface Bucket {
  label: string;
  /** Points of each player, in the board's order. */
  points: number[];
}

/**
 * colorOf gives a player's color. It follows the player, not their rank, so a
 * filter never changes it. After 8 players the rest are gray.
 */
export function colorOf({ joined }: BoardPlayer): string {
  return joined < 8 ? `var(--c${joined})` : "var(--soft)";
}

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
        ${buckets.map((bucket, index) => day(board, bucket, x(index), step, y))}
      </svg>
    </div>
  </section>`;
}

/** day is a column of the chart that shows its numbers while pointed at. */
function day(
  { players }: Board,
  { label, points }: Bucket,
  x: number,
  step: number,
  y: (points: number) => number,
): Html {
  const left = x + TIP_WIDTH + 12 > WIDTH ? x - TIP_WIDTH - 10 : x + 10;
  return html`<g class="day">
    <rect
      class="hit"
      x="${round(x - step / 2)}"
      y="0"
      width="${round(step)}"
      height="${PLOT.bottom}"
    />
    <g class="tip">
      <line
        class="hair"
        x1="${x}"
        x2="${x}"
        y1="${PLOT.top}"
        y2="${PLOT.bottom}"
      />
      ${players.map(
        (player, who) =>
          html`<circle
            class="dot"
            cx="${x}"
            cy="${y(points[who] ?? 0)}"
            r="5"
            fill="${colorOf(player)}"
          />`,
      )}
      <rect
        class="box"
        x="${left}"
        y="${PLOT.top}"
        width="${TIP_WIDTH}"
        height="${ROW * (players.length + 1) + 10}"
        rx="6"
      />
      <text x="${left + 10}" y="${PLOT.top + ROW}">${label}</text>
      ${players.map((player, who) => {
        const line = PLOT.top + ROW * (who + 2);
        return html`<line
            x1="${left + 10}"
            x2="${left + 22}"
            y1="${line - 4}"
            y2="${line - 4}"
            stroke="${colorOf(player)}"
            stroke-width="3"
          /><text class="value" x="${left + 28}" y="${line}"
            >${points[who]}</text
          ><text x="${left + 68}" y="${line}">${shorten(player.name)}</text>`;
      })}
    </g>
  </g>`;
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

/** sparkline draws numbers as small bars. The highest is full. */
export function sparkline(numbers: number[]): Html {
  const top = Math.max(...numbers, 1);
  return html`<svg
    class="spark"
    width="${numbers.length * 6}"
    height="24"
    role="img"
    aria-label="Points on each of the last ${numbers.length} full days: ${numbers.join(", ")}"
  >
    ${numbers.map((number, index) => {
      const height = number === 0 ? 1 : Math.max(3, round((number / top) * 24));
      return html`<rect
        x="${index * 6}"
        y="${24 - height}"
        width="4"
        height="${height}"
        rx="1"
      />`;
    })}
  </svg>`;
}

/** shortDate writes 2026-01-31 as Jan 31. */
export function shortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** niceTop gives a round, even number for the top of the scale. */
function niceTop(most: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
  const top = [1, 2, 4, 6, 8, 10].find((times) => times * size >= most) ?? 10;
  return Math.max(top * size, 2);
}

function shorten(name: string): string {
  return name.length > 15 ? `${name.slice(0, 14)}…` : name;
}

function round(number: number): number {
  return Math.round(number * 10) / 10;
}
