/** Game is the settings of the one game in this database. */
export interface Game {
  name: string;
  /** Decides when a day starts and ends, for every player. */
  timeZone: string;
}

/** Action is something that earns points. */
export interface Action {
  name: string;
  label: string;
  points: number;
  /** At most this many a day count. Null means no limit. */
  dailyCap: number | null;
  /** True when it is read from X, so nobody can add it by hand. */
  automatic: boolean;
}

/** Player is somebody who joined. */
export interface Player {
  id: number;
  /** The address they sign in with. Never show it to other players. */
  email: string;
  name: string;
  /** Their X handle, without the @. */
  x: string | null;
  /** Points that make a day count toward their streak. */
  dailyGoal: number;
}

/** Entry is something a player did. */
export interface Entry {
  date: string;
  action: string;
  /** The player's post on X that it is about. */
  postId?: string;
  /** Tells the other person apart without naming them. */
  who?: string;
  note?: string;
}

/** loadGame reads the game's settings. */
export async function loadGame(db: D1Database): Promise<Game> {
  const game = await db
    .prepare("SELECT name, time_zone AS timeZone FROM game")
    .first<Game>();
  if (!game) throw new Error("the database has no game: apply the migrations");
  return game;
}

/** loadActions reads what earns points, in the order to show it. */
export async function loadActions(db: D1Database): Promise<Action[]> {
  const { results } = await db
    .prepare(
      `SELECT name, label, points, daily_cap AS dailyCap, automatic
       FROM actions ORDER BY position`,
    )
    .all<Omit<Action, "automatic"> & { automatic: number }>();
  return results.map((row) => ({ ...row, automatic: row.automatic === 1 }));
}

/** loadPlayers reads everyone who joined, in the order they joined. */
export async function loadPlayers(db: D1Database): Promise<Player[]> {
  const { results } = await db
    .prepare(
      `SELECT id, email, name, x, daily_goal AS dailyGoal
       FROM players ORDER BY id`,
    )
    .all<Player>();
  return results;
}

/**
 * addEntries stores a player's entries and gives how many were new. What is
 * already there is skipped.
 */
export async function addEntries(
  db: D1Database,
  playerId: number,
  entries: Entry[],
): Promise<number> {
  if (entries.length === 0) return 0;
  const insert = db.prepare(
    `INSERT INTO entries (player_id, date, action, post_id, who, note)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING`,
  );
  const results = await db.batch(
    entries.map(({ date, action, postId, who, note }) =>
      insert.bind(
        playerId,
        date,
        action,
        postId ?? null,
        who ?? null,
        note ?? null,
      ),
    ),
  );
  return results.reduce((total, { meta }) => total + meta.changes, 0);
}
