import { afterAll, expect, test } from "bun:test";
import { loadBoard } from "../src/board.ts";
import { addEntries, loadActions, loadGame } from "../src/game.ts";
import { addPlayer, startDatabases } from "./helpers/database.ts";

const databases = await startDatabases();
afterAll(() => databases.stop());

const today = "2026-01-15";
const week = { from: "2026-01-12", to: today };
const all = { from: "2000-01-01", to: today };

test("a new game starts with a name and point values", async () => {
  const db = await databases.newGame();
  expect(await loadGame(db)).toEqual({ name: "Outpost", timeZone: "UTC" });
  const actions = await loadActions(db);
  expect(actions[0]).toEqual({
    name: "reply",
    label: "Reply to somebody",
    points: 1,
    dailyCap: null,
    automatic: true,
  });
  expect(actions.at(-1)?.automatic).toBe(false);
  expect((await loadBoard(db, all, today)).players).toEqual([]);
});

test("the board holds the days of the range, best player first", async () => {
  const db = await databases.newGame();
  const ada = await addPlayer(db, "Ada");
  const bo = await addPlayer(db, "Bo");
  await addEntries(db, ada, [
    { date: "2026-01-11", action: "post", postId: "1" },
    { date: "2026-01-12", action: "post", postId: "2" },
    { date: "2026-01-16", action: "post", postId: "3" },
  ]);
  await addEntries(db, bo, [
    { date: "2026-01-12", action: "conversation", postId: "4", who: "a" },
    { date: "2026-01-14", action: "reply", postId: "4" },
    { date: "2026-01-14", action: "reply", postId: "5" },
    { date: today, action: "reply", postId: "6" },
  ]);
  const board = await loadBoard(db, week, today);
  expect(board.days).toHaveLength(4);
  expect(board.players).toMatchObject([
    {
      name: "Bo",
      x: "bo",
      points: 8,
      daily: [5, 0, 2, 1],
      actions: { conversation: 1, reply: 3 },
    },
    { name: "Ada", points: 2, daily: [2, 0, 0, 0], actions: { post: 1 } },
  ]);
  const ever = await loadBoard(db, all, today);
  expect(ever.range).toEqual({ from: "2026-01-11", to: today });
  expect(ever.players.map(({ points }) => points)).toEqual([8, 4]);
  expect(JSON.stringify(ever)).not.toContain("example.com");
});

test("a range before the first entry is empty", async () => {
  const db = await databases.newGame();
  await addEntries(db, await addPlayer(db, "Ada"), [
    { date: "2026-01-14", action: "post", postId: "1" },
  ]);
  const old = { from: "2025-01-01", to: "2025-01-31" };
  const { days, players } = await loadBoard(db, old, today);
  expect([days.length, players[0]?.points]).toEqual([1, 0]);
});

test("the same thing never scores twice", async () => {
  const db = await databases.newGame();
  const ada = await addPlayer(db, "Ada");
  const bo = await addPlayer(db, "Bo");
  const [date, later] = ["2026-01-13", "2026-01-14"];
  const entries = [
    { date, action: "post", postId: "1" },
    { date, action: "new-person", postId: "1", who: "a" },
    { date, action: "conversation", postId: "1", who: "a" },
  ];
  expect(await addEntries(db, ada, entries)).toBe(3);
  expect(await addEntries(db, ada, entries)).toBe(0);
  const next = entries.map((entry) => ({ ...entry, date: later }));
  expect(await addEntries(db, ada, next)).toBe(1);
  expect(await addEntries(db, bo, entries)).toBe(3);
  const byHand = { date, action: "feedback" };
  expect(await addEntries(db, ada, [byHand, byHand])).toBe(2);
});

test("new point values and caps change past scores", async () => {
  const db = await databases.newGame();
  await addEntries(db, await addPlayer(db, "Ada"), [
    { date: "2026-01-13", action: "post", postId: "1" },
    { date: "2026-01-13", action: "post", postId: "2" },
    { date: "2026-01-14", action: "post", postId: "3" },
  ]);
  await db.exec("UPDATE actions SET points = 10, daily_cap = 1");
  const [ada] = (await loadBoard(db, week, today)).players;
  expect(ada).toMatchObject({ points: 20, actions: { post: 2 } });
});

test("two games share nothing", async () => {
  const [one, two] = [await databases.newGame(), await databases.newGame()];
  await addEntries(one, await addPlayer(one, "Ada"), [
    { date: today, action: "post", postId: "1" },
  ]);
  await one.exec("UPDATE game SET name = 'First'");
  expect((await loadBoard(two, all, today)).players).toEqual([]);
  expect((await loadGame(two)).name).toBe("Outpost");
});
