import type { Board } from "../board.ts";
import { type Html, html } from "./html.ts";
import { colorOf, round } from "./marks.ts";

/** WIDTH is the chart's width, in its own units. */
export const WIDTH = 900;
/** HEIGHT is the chart's height. */
export const HEIGHT = 300;
/** PLOT is where the lines go, inside the labels. */
export const PLOT = { left: 48, right: 872, top: 12, bottom: 270 };
const ROW = 20;
const TIP_WIDTH = 210;

/** Bucket is one point in time on the chart. */
export interface Bucket {
  label: string;
  /** Points of each player, in the board's order. */
  points: number[];
}

/** chartDay is a column of the chart that shows its numbers while pointed at. */
export function chartDay(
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

function shorten(name: string): string {
  return name.length > 15 ? `${name.slice(0, 14)}…` : name;
}
