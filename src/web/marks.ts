import type { BoardPlayer } from "../board.ts";
import { type Html, html } from "./html.ts";

/**
 * colorOf gives a player's color. It follows the player, not their rank, so a
 * filter never changes it. After 6 players the rest are gray.
 */
export function colorOf({ joined }: BoardPlayer): string {
  return joined < 6 ? `var(--c${joined})` : "var(--wz-text-muted)";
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

/** round keeps one decimal, which is enough for a drawing. */
export function round(number: number): number {
  return Math.round(number * 10) / 10;
}
