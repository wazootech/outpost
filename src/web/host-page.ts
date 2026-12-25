import type { Action, Game } from "../game.ts";
import type { PlayerSync } from "../sync.ts";
import { type Html, html } from "./html.ts";

/** HostView is what the host sees. */
export interface HostView {
  game: Game;
  actions: Action[];
  players: PlayerSync[];
  today: string;
}

/** hostPage lets the host run the game. */
export function hostPage({ game, actions, players, today }: HostView): Html {
  return html`<h1>Run the game</h1>
    <section>
      <h2>Game</h2>
      <form class="stack" method="post" action="/host/game">
        <label
          >Name <input name="name" value="${game.name}" maxlength="40" required
        /></label>
        <label
          >Time zone <input name="timeZone" value="${game.timeZone}" required
        /></label>
        <p class="soft">
          Decides when a day starts. Days that are already stored stay as they
          are.
        </p>
        <button>Save</button>
      </form>
    </section>
    ${pointValues(actions)}
    <section>
      <h2>Players</h2>
      <p class="soft">Cloudflare Access decides who can sign in and join.</p>
      <ul>
        ${players.map(playerRow)}
      </ul>
    </section>
    <section>
      <h2>Catch up</h2>
      <form class="stack" method="post" action="/host/catch-up">
        <label
          >Read X again since
          <input type="date" name="since" max="${today}" required />
        </label>
        <p class="soft">
          Fills gaps for every player. A long catch-up costs more: up to about
          $0.45 for each player.
        </p>
        <button>Catch up</button>
      </form>
    </section>`;
}

function pointValues(actions: Action[]): Html {
  return html`<section>
    <h2>Points</h2>
    <form method="post" action="/host/points">
      <div class="wide">
        <table>
          <thead>
            <tr>
              <th>What</th>
              <th>Points</th>
              <th>Most a day</th>
            </tr>
          </thead>
          <tbody>
            ${actions.map(
              ({ name, label, points, dailyCap }) =>
                html`<tr>
                  <th scope="row">${label}</th>
                  <td>
                    <input
                      type="number"
                      name="points-${name}"
                      value="${points}"
                      min="0"
                      max="1000"
                      required
                      aria-label="Points for ${label}"
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      name="cap-${name}"
                      value="${dailyCap}"
                      min="1"
                      max="1000"
                      placeholder="no limit"
                      aria-label="Most a day for ${label}"
                    />
                  </td>
                </tr>`,
            )}
          </tbody>
        </table>
      </div>
      <p class="soft">A change also counts for past days.</p>
      <button>Save</button>
    </form>
  </section>`;
}

function playerRow({ id, name, email, x, last }: PlayerSync): Html {
  const when = last && new Date(last.finishedAt * 1000).toISOString();
  return html`<li>
    <form method="post" action="/host/remove">
      <strong>${name}</strong> <span class="soft">${email}</span>
      <label
        ><input type="checkbox" name="sure" value="yes" required /> Delete all
        their points</label
      >
      <button name="id" value="${id}">Remove ${name}</button>
    </form>
    <p class="soft">
      ${x ? `@${x}` : "No X handle"}.
      ${last && `Last read ${when?.slice(0, 16).replace("T", " ")} UTC, ${last.added} new.`}
      ${last?.problem && html`<br /><span class="error">Problem: ${last.problem}</span>`}
    </p>
  </li>`;
}
