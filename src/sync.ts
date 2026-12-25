import { dateIn } from "./dates.ts";
import { addEntries, type Game, loadPlayers, type Player } from "./game.ts";
import type { Limits } from "./limits.ts";
import { newReplyEntries } from "./replies.ts";
import { newEntries, type XReader } from "./x.ts";

/** Synced is what one step of a sync did for a player. */
export interface Synced {
  added: number;
  /** Says what a limit left out. */
  missed: string[];
}

/** SyncJob is what a sync of one player works from. */
export interface SyncJob {
  db: D1Database;
  reader: XReader;
  game: Game;
  player: Player & { x: string };
  limits: Limits;
}

/** syncPosts stores the player's new posts and replies to other people. */
export async function syncPosts(job: SyncJob): Promise<Synced> {
  const { db, reader, game, player, limits } = job;
  const stored = await column(
    db,
    "SELECT post_id FROM entries WHERE player_id = ? AND who IS NULL",
    player.id,
  );
  const profile = { handle: player.x, timeZone: game.timeZone, stored };
  const { entries, missed } = await newEntries(profile, reader, limits);
  return { added: await addEntries(db, player.id, entries), missed };
}

/**
 * syncReplies stores what other people's replies earn the player. Run it after
 * syncPosts, which stores the replies that somebody may have answered.
 */
export async function syncReplies(job: SyncJob): Promise<Synced> {
  const { db, reader, game, player, limits } = job;
  const { id } = player;
  const mine = (sql: string) => column(db, sql, id);
  const [written, talked, known, players] = await Promise.all([
    mine(
      "SELECT post_id FROM entries WHERE player_id = ? AND action = 'reply'",
    ),
    mine(
      `SELECT who || ' ' || date FROM entries
       WHERE player_id = ? AND action = 'conversation' AND who IS NOT NULL`,
    ),
    mine("SELECT who FROM people WHERE player_id = ?"),
    loadPlayers(db),
  ]);
  const { entries, missed, met } = await newReplyEntries(reader, {
    handle: player.x,
    timeZone: game.timeZone,
    written,
    talked,
    known,
    players: players.flatMap(({ x }) => x ?? []),
    limits,
  });
  const added = await addEntries(db, id, entries);
  // Last, so a failure above looks them up again instead of losing them.
  if (met.length > 0) {
    const meet = db.prepare("INSERT OR IGNORE INTO people VALUES (?, ?)");
    await db.batch(met.map((who) => meet.bind(id, who)));
  }
  return { added, missed };
}

/** recordSync keeps what a sync did for a player, for the host to see. */
export async function recordSync(
  db: D1Database,
  playerId: number,
  { added, missed }: Synced,
  now: Date,
): Promise<void> {
  const problem = missed.join("\n") || null;
  await db
    .prepare(
      `INSERT INTO syncs (player_id, finished_at, added, problem)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(playerId, Math.floor(now.getTime() / 1000), added, problem)
    .run();
}

/** PlayerSync is a player with how their last sync went. */
export interface PlayerSync extends Player {
  /** Null before the first sync. */
  last: {
    /** In seconds since 1970. */
    finishedAt: number;
    added: number;
    problem: string | null;
  } | null;
}

/** loadPlayerSyncs reads every player with their last sync. */
export async function loadPlayerSyncs(db: D1Database): Promise<PlayerSync[]> {
  const [players, { results }] = await Promise.all([
    loadPlayers(db),
    db
      .prepare(
        `SELECT player_id AS playerId, finished_at AS finishedAt, added, problem
         FROM syncs WHERE id IN (SELECT MAX(id) FROM syncs GROUP BY player_id)`,
      )
      .all<NonNullable<PlayerSync["last"]> & { playerId: number }>(),
  ]);
  return players.map((player) => ({
    ...player,
    last: results.find(({ playerId }) => playerId === player.id) ?? null,
  }));
}

/**
 * isMidnightHour says whether a game's day started within the last hour. The
 * clock that starts syncs ticks every hour, because each game has its own zone.
 */
export function isMidnightHour(game: Game, now: Date): boolean {
  const hourAgo = new Date(now.getTime() - 3_600_000);
  return dateIn(game.timeZone, now) !== dateIn(game.timeZone, hourAgo);
}

async function column(
  db: D1Database,
  sql: string,
  playerId: number,
): Promise<Set<string>> {
  const rows = await db.prepare(sql).bind(playerId).raw<[string | null]>();
  return new Set(rows.flatMap(([value]) => value ?? []));
}
