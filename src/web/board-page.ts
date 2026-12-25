import type { Board, BoardPlayer } from "../board.ts";
import type { Action, Game } from "../game.ts";
import type { Period } from "../range.ts";
import { colorOf, progressChart, shortDate, sparkline } from "./chart.ts";
import { type Html, html } from "./html.ts";
import { page } from "./page.ts";

const PERIOD_NAMES: Record<Period, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  all: "All time",
};

/** BoardView is what the leaderboard page shows. */
export interface BoardView {
  game: Game;
  actions: Action[];
  board: Board;
  /** The chosen ready-made range. Null for custom dates. */
  period: Period | null;
}

/** boardPage shows the leaderboard, its filters and everyone's progress. */
export function boardPage({
  game,
  actions,
  board,
  period,
}: BoardView): Response {
  const { from, to } = board.range;
  const dates =
    from === to ? shortDate(to) : `${shortDate(from)} to ${shortDate(to)}`;
  return page(
    game,
    "Leaderboard",
    html`<h1>Leaderboard</h1>
      <nav class="filters" aria-label="Dates">
        ${Object.entries(PERIOD_NAMES).map(
          ([name, label]) =>
            html`<a
              href="/?period=${name}"
              ${name === period && html`aria-current="page"`}
              >${label}</a
            >`,
        )}
        <form action="/">
          <label
            >From <input type="date" name="from" value="${from}" required
          /></label>
          <label
            >to <input type="date" name="to" value="${to}" required
          /></label>
          <button>Show</button>
        </form>
      </nav>
      ${
        board.players.length === 0
          ? html`<section>Nobody has joined yet.</section>`
          : html`${standings(board.players, dates)} ${progressChart(board)}
            ${breakdown(board, actions)} ${dailyTable(board)}`
      }`,
  );
}

function standings(players: BoardPlayer[], dates: string): Html {
  return html`<section>
    <h2>${dates}</h2>
    <div class="wide">
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th>Points</th>
            <th>Last 14 days</th>
            <th>Change</th>
            <th>Streak</th>
          </tr>
        </thead>
        <tbody>
          ${players.map(
            (player) =>
              html`<tr>
                <th scope="row">${nameOf(player)}</th>
                <td class="points">${player.points}</td>
                <td>${sparkline(player.trend.days)}</td>
                <td>${changeText(player.trend.change)}</td>
                <td>
                  ${player.streak} ${player.streak === 1 ? "week" : "weeks"}
                </td>
              </tr>`,
          )}
        </tbody>
      </table>
    </div>
    <p class="soft">
      The bars show each player's last 14 full days, scaled to their own best
      day. Change compares the last 7 full days with the 7 before. Both stay the
      same whatever dates you pick.
    </p>
  </section>`;
}

function nameOf(player: BoardPlayer): Html {
  return html`<i class="key" style="background:${colorOf(player)}"></i>${
      player.x
        ? html`<a href="https://x.com/${player.x}" rel="noreferrer"
            >${player.name}</a
          >`
        : player.name
    }`;
}

/** changeText writes a change with an arrow, such as `▲ 12`. */
export function changeText(change: number | null): string {
  if (change === null) return "too early";
  if (change === 0) return "same";
  return `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}`;
}

function breakdown({ players }: Board, actions: Action[]): Html {
  return numbers(
    "What earned points",
    actions.map(({ label, points }) => `${label} (${points} each)`),
    players,
    ({ actions: done }, index) => done[actions[index]?.name ?? ""] ?? 0,
  );
}

function dailyTable({ days, players }: Board): Html {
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
