import { isTimeZone } from "./dates.ts";
import { type Form, text, whole } from "./form.ts";
import { loadActions } from "./game.ts";

/** saveGame changes the game's name and time zone. */
export async function saveGame(db: D1Database, form: Form): Promise<void> {
  const name = text(form("name"), "The game's name", 40);
  const timeZone = form("timeZone");
  if (!isTimeZone(timeZone)) {
    throw new RangeError("Write a time zone such as America/New_York");
  }
  await db
    .prepare("UPDATE game SET name = ?, time_zone = ?")
    .bind(name, timeZone)
    .run();
}

/** saveActions changes what each action is worth. */
export async function saveActions(db: D1Database, form: Form): Promise<void> {
  const update = db.prepare(
    "UPDATE actions SET points = ?, daily_cap = ? WHERE name = ?",
  );
  const actions = await loadActions(db);
  await db.batch(
    actions.map(({ name, label }) => {
      const cap = form(`cap-${name}`);
      return update.bind(
        whole(form(`points-${name}`), `Points for "${label}"`, 0, 1000),
        cap === "" ? null : whole(cap, `The limit for "${label}"`, 1, 1000),
        name,
      );
    }),
  );
}
