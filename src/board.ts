import { loadPlayers, type Player } from "./game.ts";
import { daysIn, type Range } from "./range.ts";
import {
  type PointsByDay,
  pointsIn,
  streakOf,
  type Trend,
  trendOf,
} from "./stats.ts";

/** Board is the leaderboard for a range of days. It is safe to show anyone. */
export interface Board {
  /** Never before the first entry or after today, so charts have no empty years. */
  range: Range;
  /** Every day of the range, for the players' `daily`. */
  days: string[];
  /** The most points first. */
  players: BoardPlayer[];
}

/** BoardPlayer is one player's row. */
export interface BoardPlayer {
  id: number;
  name: string;
  x: string | null;
  /** How many players joined before this one. */
  joined: number;
  /** Points in the range. */
  points: number;
  /** Points on each day of the range. */
  daily: number[];
  /** How often each action counted in the range. */
  actions: Record<string, number>;
  /** Weeks in a row that met the goal, up to today. */
  streak: number;
  /** The last two weeks, whatever the range. */
  trend: Trend;
}

interface DayRow {
  playerId: number;
  date: string;
  action: string;
  times: number;
  points: number;
}

/** loadBoard works out the leaderboard for a range, as it stands today. */
export async function loadBoard(
  db: D1Database,
  range: Range,
  today: string,
): Promise<Board> {
  const [players, rows] = await Promise.all([
    loadPlayers(db),
    loadDays(db, today),
  ]);
  const to = range.to > today ? today : range.to;
  const first = rows[0]?.date ?? to;
  const from = [first, range.from].sort().at(-1) ?? range.from;
  const shown = { from: from > to ? to : from, to };
  const days = daysIn(shown);
  const board = players.map((player, joined) => {
    const own = rows.filter(({ playerId }) => playerId === player.id);
    return { ...boardPlayer(player, own, shown, days, today), joined };
  });
  board.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return { range: shown, days, players: board };
}

function boardPlayer(
  { id, name, x, dailyGoal }: Player,
  rows: DayRow[],
  range: Range,
  days: string[],
  today: string,
): Omit<BoardPlayer, "joined"> {
  const points: PointsByDay = new Map();
  const actions: Record<string, number> = {};
  for (const row of rows) {
    points.set(row.date, (points.get(row.date) ?? 0) + row.points);
    if (row.date < range.from || row.date > range.to) continue;
    actions[row.action] = (actions[row.action] ?? 0) + row.times;
  }
  return {
    id,
    name,
    x,
    points: pointsIn(points, range),
    daily: days.map((day) => points.get(day) ?? 0),
    actions,
    streak: streakOf(points, dailyGoal, today),
    trend: trendOf(points, today),
  };
}

/** loadDays adds up each player's days by action, after the daily caps. */
async function loadDays(db: D1Database, today: string): Promise<DayRow[]> {
  const { results } = await db
    .prepare(
      `SELECT player_id AS playerId, date, action,
         MIN(SUM(count), COALESCE(daily_cap, SUM(count))) AS times,
         MIN(SUM(count), COALESCE(daily_cap, SUM(count))) * points AS points
       FROM entries JOIN actions ON actions.name = entries.action
       WHERE date <= ?
       GROUP BY player_id, date, action
       ORDER BY date`,
    )
    .bind(today)
    .all<DayRow>();
  return results;
}
