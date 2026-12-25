import { afterAll, expect, test } from "bun:test";
import { handle } from "../src/app.ts";
import type { Board } from "../src/board.ts";
import { addEntries } from "../src/game.ts";
import { changeText } from "../src/web/board-page.ts";
import { addPlayer, startDatabases } from "./helpers/database.ts";

const databases = await startDatabases();
afterAll(() => databases.stop());

const now = new Date("2026-01-15T12:00:00Z");
const db = await databases.newGame();
const ada = await addPlayer(db, "Ada");
await addPlayer(db, "<b>Bo</b>", "bo");
await addEntries(db, ada, [
  { date: "2025-12-20", action: "post", postId: "1" },
  { date: "2026-01-02", action: "post", postId: "2" },
  { date: "2026-01-13", action: "post", postId: "3" },
  { date: "2026-01-15", action: "reply", postId: "4" },
]);

const site = { db, hosts: "", now, catchUp: async () => {} };
const visit = (path: string, email: string | null = "ada@example.com") =>
  handle(new Request(`https://game.example${path}`), { ...site, email });
const board = async (query: string) =>
  (await (await visit(`/api/leaderboard${query}`)).json()) as Board;

test("nobody sees anything without signing in", async () => {
  for (const path of [
    "/",
    "/api/leaderboard",
    "/style.css",
    "/fonts/inter.woff2",
    "/nope",
  ]) {
    const answer = await visit(path, null);
    expect(answer.status).toBe(403);
    expect(await answer.text()).not.toContain("Ada");
  }
});

test("the page and the API show the same points for every filter", async () => {
  const expected = {
    "": 3,
    "?period=today": 1,
    "?period=week": 3,
    "?period=month": 5,
    "?period=all": 7,
    "?from=2025-12-20&to=2026-01-02": 4,
  };
  for (const [query, points] of Object.entries(expected)) {
    const { players } = await board(query);
    expect(players[0]).toMatchObject({ name: "Ada", points });
    const text = await (await visit(`/${query}`)).text();
    const shown = /<td class="points">(\d+)<\/td>/.exec(text)?.[1];
    expect(Number(shown)).toBe(points);
  }
});

test("dates after today are cut off", async () => {
  const { days } = await board("?from=2026-01-14&to=2999-01-01");
  expect(days).toEqual(["2026-01-14", "2026-01-15"]);
  expect((await board("?from=2999-01-01&to=2999-01-02")).days).toEqual([
    "2026-01-15",
  ]);
});

test("the chosen filter is marked, and custom dates mark none", async () => {
  const marked = async (path: string) =>
    /aria-current="page"[^<]*/.exec(await (await visit(path)).text())?.[0];
  expect(await marked("/")).toContain("This week");
  expect(await marked("/?period=all")).toContain("All time");
  expect(await marked("/?from=2026-01-01&to=2026-01-02")).toBeUndefined();
});

test("wrong dates get an explanation", async () => {
  const api = await visit("/api/leaderboard?period=year");
  expect(api.status).toBe(400);
  expect(await api.json()).toEqual({
    error: "period must be today, week, month, all",
  });
  expect((await visit("/?from=never")).status).toBe(400);
});

test("names can't add markup, and emails are never shown", async () => {
  for (const path of ["/?period=all", "/api/leaderboard"]) {
    const answer = await visit(path);
    const text = await answer.text();
    if (path.startsWith("/?")) {
      expect(text).toContain("&lt;b&gt;Bo&lt;/b&gt;");
      expect(text).not.toContain("<b>");
    }
    expect(text).not.toContain("@example.com");
    expect(answer.headers.get("cache-control")).toContain("no-store");
  }
});

test("a player keeps their place in the joining order", async () => {
  const { players } = await board("");
  expect(players.map(({ joined }) => joined)).toEqual([0, 1]);
});

test("a long range is charted by week", async () => {
  await addEntries(db, ada, [
    { date: "2025-10-01", action: "post", postId: "0" },
  ]);
  expect(await (await visit("/?period=all")).text()).toContain(
    "Points per week",
  );
  expect(await (await visit("/?period=month")).text()).toContain(
    "Points per day",
  );
  expect(await (await visit("/?period=today")).text()).not.toContain(
    '<svg\n      class="chart"',
  );
});

test("the page finds its styles and every font in them", async () => {
  const css = await (await visit("/style.css")).text();
  // The first is from Wazoo's tokens, the second from our own file.
  expect(css).toContain('[data-wz-density="compact"]');
  const fonts = [...css.matchAll(/url\("([^"]+)"\)/g)].map(([, url]) => url);
  expect(fonts).toHaveLength(3);
  for (const font of fonts) {
    const { headers } = await visit(font ?? "");
    expect(headers.get("Content-Type")).toBe("font/woff2");
  }
  const home = await visit("/");
  expect(home.headers.get("Content-Security-Policy")).toContain(
    "font-src 'self'",
  );
  expect(await home.text()).toContain(
    '<html lang="en" data-wz-density="compact">',
  );
});

test("the page has an icon that it may load", async () => {
  const home = await visit("/");
  expect(home.headers.get("Content-Security-Policy")).toContain(
    "img-src 'self'",
  );
  const icon = /rel="icon"[^>]*href="([^"]+)"/.exec(await home.text())?.[1];
  const file = await visit(icon ?? "");
  expect(file.headers.get("Content-Type")).toBe("image/svg+xml");
  expect(await file.text()).toContain("<svg");
});

test("styles use only colors and sizes that exist", async () => {
  const css = await (await visit("/style.css")).text();
  const defined = new Set(css.match(/--[\w-]+(?=:)/g));
  const used = [...css.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name]) => name);
  expect(used.filter((name) => !defined.has(name ?? ""))).toEqual([]);
});

test("other addresses and methods are refused", async () => {
  expect((await visit("/nope")).status).toBe(404);
  const post = new Request("https://game.example/", { method: "PUT" });
  const answer = await handle(post, { ...site, email: "ada@example.com" });
  expect(answer.status).toBe(405);
});

test("a change reads as up, down or same", () => {
  expect([3, -3, 0, null].map(changeText)).toEqual([
    "▲ 3",
    "▼ 3",
    "same",
    "too early",
  ]);
});
