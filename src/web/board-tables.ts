import type { Board, BoardPlayer } from "../board.ts";
import type { Action } from "../game.ts";
import { type Html, html } from "./html.ts";

/** breakdown shows how often each action earned points. */
export function breakdown({ players }: Board, actions: Action[]): Html {
  return numbers(
    "What earned points",
    actions.map(({ label, points }) => `${label} (${points} each)`),
    players,
    ({ actions: done }, index) => done[actions[index]?.name ?? ""] ?? 0,
  );
}

/** dailyTable has every number of the chart. */
export function dailyTable({ days, players }: Board): Html {
  const table = numbers(
    "Points on each day",
    days,
    players,
    ({ daily }, index) => daily[index] ?? 0,
  );
  return html`<details>
    <summary>Show every day as a table</summary>
    ${table}
  </details>`;
}

/** numbers is a table with a column for each player. */
function numbers(
  title: string,
  rows: string[],
  players: BoardPlayer[],
  value: (player: BoardPlayer, row: number) => number,
): Html {
  return html`<section>
    <h2>${title}</h2>
    <div class="wide">
      <table>
        <thead>
          <tr>
            <th></th>
            ${players.map((player) => html`<th scope="col">${player.name}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${rows.map(
            (name, index) =>
              html`<tr>
                <th scope="row">${name}</th>
                ${players.map((player) => html`<td>${value(player, index)}</td>`)}
              </tr>`,
          )}
        </tbody>
      </table>
    </div>
  </section>`;
}
