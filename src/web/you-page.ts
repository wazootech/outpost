import type { Action, Player } from "../game.ts";
import type { ManualEntry } from "../manage.ts";
import { type Html, html } from "./html.ts";

/** YouView is what a visitor sees about themselves. */
export interface YouView {
  email: string;
  /** Null when they haven't joined yet. */
  player: Player | null;
  actions: Action[];
  manual: ManualEntry[];
  today: string;
}

/** youPage lets a visitor join, change their details, log by hand and leave. */
export function youPage(view: YouView): Html {
  const { email, player } = view;
  return html`<h1>${player ? "You" : "Join the game"}</h1>
    <p class="soft">
      Signed in as ${email}. Only the host can see this address.
    </p>
    <section>
      <form class="stack" method="post" action="/you">
        <label
          >Name
          <input name="name" value="${player?.name}" maxlength="40" required
        /></label>
        <label
          >X handle
          <input
            name="x"
            value="${player?.x}"
            placeholder="@you"
            maxlength="16"
          />
        </label>
        <p class="soft">
          Only add your own. Your public posts and the replies to them are read
          every night, through Monid. Leave it empty to stop.
        </p>
        <label
          >Points a day to aim for
          <input
            name="dailyGoal"
            type="number"
            min="1"
            max="1000"
            value="${player?.dailyGoal ?? 10}"
            required
          />
        </label>
        <p class="soft">A week with 5 such days adds to your streak.</p>
        <button>${player ? "Save" : "Join"}</button>
      </form>
    </section>
    ${player && html`${manualEntries(view)} ${leaving()}`}`;
}

function manualEntries({ actions, manual, today }: YouView): Html {
  return html`<section>
    <h2>What X can't show</h2>
    <form class="stack" method="post" action="/you/log">
      <label
        >What happened
        <select name="action">
          ${actions
            .filter(({ automatic }) => !automatic)
            .map(
              ({ name, label, points }) =>
                html`<option value="${name}">
                  ${label} (${points} points)
                </option>`,
            )}
        </select>
      </label>
      <label
        >When
        <input type="date" name="date" value="${today}" max="${today}" required
      /></label>
      <label>Note, only for you <input name="note" maxlength="200" /></label>
      <button>Add</button>
    </form>
    <ul>
      ${manual.map(
        ({ id, date, label, note }) =>
          html`<li>
            <form method="post" action="/you/unlog">
              ${date}:
              ${label}${note && html` <span class="soft">${note}</span>`}
              <button
                name="id"
                value="${id}"
                aria-label="Remove ${label} on ${date}"
              >
                Remove
              </button>
            </form>
          </li>`,
      )}
    </ul>
  </section>`;
}

function leaving(): Html {
  return html`<section>
    <h2>Leave the game</h2>
    <form class="stack" method="post" action="/you/leave">
      <label class="check"
        ><input type="checkbox" name="sure" value="yes" required /> Delete my
        name, handle and all my points. This can't be undone.</label
      >
      <button>Leave</button>
    </form>
  </section>`;
}
