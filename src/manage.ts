import { isDate } from "./dates.ts";
import { type Form, text, whole } from "./form.ts";
import { loadActions, type Player } from "./game.ts";

/** ManualEntry is something a player added by hand. */
export interface ManualEntry {
  id: number;
  date: string;
  label: string;
  note: string | null;
}

/** findPlayer gives the player who signs in with an address. */
export async function findPlayer(
  db: D1Database,
  email: string,
): Promise<Player | null> {
  return db
    .prepare(
      `SELECT id, email, name, x, daily_goal AS dailyGoal
       FROM players WHERE email = ?`,
    )
    .bind(email)
    .first<Player>();
}

/** savePlayer lets somebody join, or changes what they joined with. */
export async function savePlayer(
  db: D1Database,
  email: string,
  form: Form,
): Promise<void> {
  const name = text(form("name"), "Your name", 40);
  const x = handleOf(form("x"));
  const goal = whole(form("dailyGoal"), "Your daily goal", 1, 1000);
  const taken = await db
    .prepare("SELECT 1 FROM players WHERE x = ? AND email <> ?")
    .bind(x, email)
    .first();
  if (taken) throw new RangeError(`Somebody else already plays as @${x}`);
  await db
    .prepare(
      `INSERT INTO players (email, name, x, daily_goal) VALUES (?, ?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET
         name = excluded.name, x = excluded.x, daily_goal = excluded.daily_goal`,
    )
    .bind(email, name, x, goal)
    .run();
}

/** removePlayer deletes a player and everything stored about them. */
export async function removePlayer(db: D1Database, id: number): Promise<void> {
  // The database deletes what belongs to them.
  await db.prepare("DELETE FROM players WHERE id = ?").bind(id).run();
}

/** addManualEntry stores something that can't be read from X. */
export async function addManualEntry(
  db: D1Database,
  playerId: number,
  form: Form,
  today: string,
): Promise<void> {
  const date = form("date");
  if (!isDate(date) || date > today) {
    throw new RangeError("Pick a date that isn't in the future");
  }
  const actions = await loadActions(db);
  const action = actions.find(({ name }) => name === form("action"));
  if (!action || action.automatic) {
    throw new RangeError("Pick something that isn't read from X");
  }
  const note = form("note") === "" ? null : text(form("note"), "The note", 200);
  await db
    .prepare(
      "INSERT INTO entries (player_id, date, action, note) VALUES (?, ?, ?, ?)",
    )
    .bind(playerId, date, action.name, note)
    .run();
}

/** loadManualEntries reads what a player added by hand, newest first. */
export async function loadManualEntries(
  db: D1Database,
  playerId: number,
): Promise<ManualEntry[]> {
  const { results } = await db
    .prepare(
      `SELECT id, date, label, note
       FROM entries JOIN actions ON actions.name = entries.action
       WHERE player_id = ? AND automatic = 0 ORDER BY date DESC, id DESC`,
    )
    .bind(playerId)
    .all<ManualEntry>();
  return results;
}

/** removeManualEntry deletes one of the player's own entries added by hand. */
export async function removeManualEntry(
  db: D1Database,
  playerId: number,
  form: Form,
): Promise<void> {
  await db
    .prepare(
      `DELETE FROM entries WHERE id = ? AND player_id = ?
         AND action IN (SELECT name FROM actions WHERE automatic = 0)`,
    )
    .bind(Number(form("id")), playerId)
    .run();
}

/** handleOf accepts a handle as `me` or `@me`. Empty means none. */
function handleOf(value: string): string | null {
  if (value === "") return null;
  const handle = value.replace(/^@/, "");
  if (!/^\w{1,15}$/.test(handle)) {
    throw new RangeError("Write your X handle, such as @somebody");
  }
  return handle;
}
