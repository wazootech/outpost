import { afterAll, expect, test } from "bun:test";
import { handle } from "../src/app.ts";
import { loadBoard } from "../src/board.ts";
import { addEntries, loadActions, loadGame, loadPlayers } from "../src/game.ts";
import { recordSync } from "../src/sync.ts";
import { startDatabases } from "./helpers/database.ts";

const databases = await startDatabases();
afterAll(() => databases.stop());

const ORIGIN = "https://game.example";
const now = new Date("2026-01-15T12:00:00Z");
const ADA = "ada@example.com";
const BO = "bo@example.com";
const HOST = "host@example.com";
const ADA_JOINS = { name: "Ada", x: "@ada", dailyGoal: "10" };

/** open starts a game, and gives ways to use its site as anybody. */
async function open() {
  const db = await databases.newGame();
  const caughtUp: string[] = [];
  const send = (email: string, path: string, init?: RequestInit) =>
    handle(new Request(`${ORIGIN}${path}`, init), {
      db,
      email,
      hosts: `other@example.com, ${HOST.toUpperCase()}`,
      now,
      catchUp: async (since) => caughtUp.push(since),
    });
  const post = async (
    email: string,
    path: string,
    fields: Record<string, string>,
    origin = ORIGIN,
  ) =>
    (
      await send(email, path, {
        method: "POST",
        headers: { Origin: origin },
        body: new URLSearchParams(fields),
      })
    ).status;
  const read = async (email: string, path: string) =>
    (await send(email, path)).text();
  return { caughtUp, db, post, read, send };
}

const DONE = 303;

test("somebody joins, changes their details and leaves", async () => {
  const { db, post, read } = await open();
  expect(await read(ADA, "/you")).toContain("Join the game");
  expect(await post(ADA, "/you", ADA_JOINS)).toBe(DONE);
  expect(await loadPlayers(db)).toEqual([
    { id: 1, email: ADA, name: "Ada", x: "ada", dailyGoal: 10 },
  ]);
  expect(await post(ADA, "/you", { ...ADA_JOINS, name: "A" })).toBe(DONE);
  const changed = { name: "Ada L", x: "", dailyGoal: "5" };
  expect(await post(ADA.toUpperCase(), "/you", changed)).toBe(DONE);
  expect(await loadPlayers(db)).toMatchObject([
    { id: 1, name: "Ada L", x: null, dailyGoal: 5 },
  ]);
  await addEntries(db, 1, [
    { date: "2026-01-14", action: "post", postId: "1" },
  ]);
  await recordSync(db, 1, { added: 1, missed: [] }, now);
  expect(await post(ADA, "/you/leave", {})).toBe(400);
  expect(await post(ADA, "/you/leave", { sure: "yes" })).toBe(DONE);
  for (const table of ["players", "entries", "syncs"]) {
    const { results } = await db.prepare(`SELECT * FROM ${table}`).all();
    expect(results).toEqual([]);
  }
});

test("wrong details are refused", async () => {
  const { db, post } = await open();
  await post(ADA, "/you", ADA_JOINS);
  for (const wrong of [
    { name: "" },
    { name: "x".repeat(41) },
    { x: "two words" },
    { x: "ADA" },
    { dailyGoal: "0" },
    { dailyGoal: "1.5" },
  ]) {
    const fields = { name: "Bo", x: "bo", dailyGoal: "10", ...wrong };
    expect(await post(BO, "/you", fields)).toBe(400);
  }
  expect(await loadPlayers(db)).toHaveLength(1);
});

test("players add by hand only what X can't show", async () => {
  const { db, post, read } = await open();
  const log = { action: "feedback", date: "2026-01-14", note: "liked it" };
  expect(await post(ADA, "/you/log", log)).toBe(400);
  await post(ADA, "/you", ADA_JOINS);
  await post(BO, "/you", { ...ADA_JOINS, name: "Bo", x: "bo" });
  expect(await post(ADA, "/you/log", log)).toBe(DONE);
  for (const wrong of [{ action: "post" }, { date: "2026-01-16" }]) {
    expect(await post(ADA, "/you/log", { ...log, ...wrong })).toBe(400);
  }
  expect(await read(ADA, "/you")).toContain("liked it");
  expect(await read(BO, "/you")).not.toContain("liked it");
  const points = async () => {
    const range = { from: "2026-01-01", to: "2026-01-15" };
    const { players } = await loadBoard(db, range, "2026-01-15");
    return players.find(({ name }) => name === "Ada")?.points;
  };
  expect(await points()).toBe(40);
  // Nobody can remove another player's entry, or one that X gave.
  await post(BO, "/you/unlog", { id: "1" });
  expect(await points()).toBe(40);
  await addEntries(db, 1, [
    { date: "2026-01-14", action: "post", postId: "1" },
  ]);
  await post(ADA, "/you/unlog", { id: "2" });
  expect(await points()).toBe(42);
  await post(ADA, "/you/unlog", { id: "1" });
  expect(await points()).toBe(2);
});

test("only a host can run the game", async () => {
  const { caughtUp, db, post, read, send } = await open();
  await post(ADA, "/you", ADA_JOINS);
  const before = await loadActions(db);
  const requests: [string, Record<string, string>][] = [
    ["/host/game", { name: "Mine", timeZone: "Asia/Tokyo" }],
    ["/host/points", points(9)],
    ["/host/catch-up", { since: "2026-01-01" }],
    ["/host/remove", { id: "1", sure: "yes" }],
  ];
  expect((await send(ADA, "/host")).status).toBe(403);
  expect(await read(ADA, "/")).not.toContain('href="/host"');
  for (const [path, fields] of requests) {
    expect(await post(ADA, path, fields)).toBe(403);
  }
  expect((await loadGame(db)).name).toBe("Outpost");
  expect(await loadActions(db)).toEqual(before);
  expect(caughtUp).toEqual([]);
  expect(await loadPlayers(db)).toHaveLength(1);

  expect(await read(HOST, "/")).toContain('href="/host"');
  for (const [path, fields] of requests) {
    expect(await post(HOST, path, fields)).toBe(DONE);
  }
  expect(await loadGame(db)).toEqual({ name: "Mine", timeZone: "Asia/Tokyo" });
  const after = await loadActions(db);
  expect(after.every((action) => action.points === 9)).toBe(true);
  expect(after.map(({ dailyCap }) => dailyCap)).toEqual(
    after.map(({ name }) => (name === "post" ? 2 : null)),
  );
  expect(caughtUp).toEqual(["2026-01-01"]);
  expect(await loadPlayers(db)).toEqual([]);
});

/** points fills the form with one value for all, and a limit on posts. */
function points(value: number): Record<string, string> {
  const names = "reply post new-person conversation tried feedback".split(" ");
  const fields = names.map((name) => [`points-${name}`, String(value)]);
  return { ...Object.fromEntries(fields), "cap-post": "2" };
}

test("a host's mistakes change nothing", async () => {
  const { caughtUp, db, post } = await open();
  await post(ADA, "/you", ADA_JOINS);
  const wrong: [string, Record<string, string>][] = [
    ["/host/game", { name: "Mine", timeZone: "Mars/Base" }],
    ["/host/points", { ...points(9), "points-reply": "" }],
    ["/host/points", { ...points(9), "cap-post": "0" }],
    ["/host/catch-up", { since: "2026-01-16" }],
    ["/host/remove", { id: "1" }],
  ];
  for (const [path, fields] of wrong) {
    expect(await post(HOST, path, fields)).toBe(400);
  }
  expect(await post(HOST, "/host/nope", {})).toBe(404);
  expect(await loadGame(db)).toEqual({ name: "Outpost", timeZone: "UTC" });
  expect((await loadActions(db))[0]?.points).toBe(1);
  expect(caughtUp).toEqual([]);
  expect(await loadPlayers(db)).toHaveLength(1);
});

test("another site can't send forms in a player's name", async () => {
  const { db, post } = await open();
  for (const origin of ["https://evil.example", "null"]) {
    expect(await post(ADA, "/you", ADA_JOINS, origin)).toBe(403);
  }
  expect(await loadPlayers(db)).toEqual([]);
});

test("the host sees how each player's last sync went", async () => {
  const { db, post, read } = await open();
  await post(ADA, "/you", ADA_JOINS);
  expect(await read(HOST, "/host")).not.toContain("Last read");
  await recordSync(db, 1, { added: 4, missed: ["old problem"] }, now);
  await recordSync(db, 1, { added: 7, missed: ["X is down"] }, now);
  const text = await read(HOST, "/host");
  expect(text).toContain("Last read 2026-01-15 12:00 UTC, 7 new.");
  expect(text).toContain("Problem: X is down");
  expect(text).not.toContain("old problem");
});
