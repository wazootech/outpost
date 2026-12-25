import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getPlatformProxy } from "wrangler";

const MIGRATIONS = join(import.meta.dir, "../../migrations");

/** Databases starts new games, each with its own local D1 database. */
export interface Databases {
  newGame(): Promise<D1Database>;
  stop(): Promise<void>;
}

/** startDatabases starts Cloudflare's local runtime, with room for 8 games. */
export async function startDatabases(): Promise<Databases> {
  const { env, dispose } = await getPlatformProxy<Record<string, D1Database>>({
    configPath: join(import.meta.dir, "wrangler.jsonc"),
    persist: false,
  });
  let games = 0;
  return {
    newGame: async () => {
      games += 1;
      const db = env[`GAME_${games}`];
      if (!db) throw new Error("add more databases to test/helpers");
      await migrate(db);
      return db;
    },
    stop: dispose,
  };
}

async function migrate(db: D1Database): Promise<void> {
  for (const file of readdirSync(MIGRATIONS).sort()) {
    const sql = readFileSync(join(MIGRATIONS, file), "utf8")
      .replaceAll(/--.*$/gm, "")
      .split(";")
      .filter((statement) => statement.trim() !== "");
    await db.batch(sql.map((statement) => db.prepare(statement)));
  }
}

/** addPlayer lets a made-up person join, and gives their ID. */
export async function addPlayer(
  db: D1Database,
  name: string,
  x: string | null = name.toLowerCase(),
): Promise<number> {
  const row = await db
    .prepare(
      "INSERT INTO players (email, name, x) VALUES (?, ?, ?) RETURNING id",
    )
    .bind(`${name.toLowerCase()}@example.com`, name, x)
    .first<{ id: number }>();
  if (!row) throw new Error("no player was added");
  return row.id;
}
