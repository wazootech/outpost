import type { SignedIn } from "./app.ts";
import { isDate } from "./dates.ts";
import type { Form } from "./form.ts";
import {
  addManualEntry,
  findPlayer,
  removeManualEntry,
  removePlayer,
  savePlayer,
} from "./manage.ts";
import { saveActions, saveGame } from "./settings.ts";

/** Action does what a form asks. It gives the next page, or null if unknown. */
type Action = (
  path: string,
  form: Form,
  visit: SignedIn,
) => Promise<string | null>;

/** youAction changes only the player who is signed in. */
export const youAction: Action = async (path, form, { db, email, today }) => {
  if (path === "/you") {
    await savePlayer(db, email, form);
    return "/you";
  }
  const player = await findPlayer(db, email);
  if (!player) throw new RangeError("Join the game first");
  switch (path) {
    case "/you/log":
      await addManualEntry(db, player.id, form, today);
      return "/you";
    case "/you/unlog":
      await removeManualEntry(db, player.id, form);
      return "/you";
    case "/you/leave":
      mustBeSure(form);
      await removePlayer(db, player.id);
      return "/";
    default:
      return null;
  }
};

/** hostAction changes the game. Only call it for a host. */
export const hostAction: Action = async (path, form, visit) => {
  const { db, today, catchUp } = visit;
  switch (path) {
    case "/host/game":
      await saveGame(db, form);
      return "/host";
    case "/host/points":
      await saveActions(db, form);
      return "/host";
    case "/host/remove":
      mustBeSure(form);
      await removePlayer(db, Number(form("id")));
      return "/host";
    case "/host/catch-up": {
      const since = form("since");
      if (!isDate(since) || since > today) {
        throw new RangeError("Pick a date that isn't in the future");
      }
      await catchUp(since);
      return "/host";
    }
    default:
      return null;
  }
};

function mustBeSure(form: Form): void {
  if (form("sure") !== "yes") throw new RangeError("Tick the box first");
}
