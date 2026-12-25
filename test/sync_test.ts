import { afterAll, expect, test } from "bun:test";
import { loadBoard } from "../src/board.ts";
import { loadGame, loadPlayers } from "../src/game.ts";
import { nightly } from "../src/limits.ts";
import {
  isMidnightHour,
  recordSync,
  type SyncJob,
  syncPosts,
  syncReplies,
} from "../src/sync.ts";
import type { XPost, XReader, XReply } from "../src/x.ts";
import { addPlayer, startDatabases } from "./helpers/database.ts";

const databases = await startDatabases();
afterAll(() => databases.stop());

const today = "2026-01-10";
const createdUtc = Date.parse("2026-01-10T12:00:00Z") / 1000;
const post = (id: string, to: string | null = null): XPost => ({
  id,
  createdUtc,
  isReply: to !== null,
  inReplyToUsername: to,
  isRepost: false,
  isPinned: false,
});
const from = (author: string, authorId: string, answers: string): XReply => ({
  author,
  authorId,
  createdUtc,
  answers,
});

/** job makes a sync of Ada, against an X that only holds what is given. */
async function job(posts: XPost[], replies: XReply[]) {
  const db = await databases.newGame();
  await addPlayer(db, "Ada");
  await addPlayer(db, "Bo");
  const asked: string[] = [];
  const reader: XReader = {
    posts: async () => ({ items: posts }),
    replies: async (query) => {
      asked.push(query);
      // Zoe is a regular, so a search for older replies finds some.
      const older = { ...from("zoe", "3", "0"), createdUtc: createdUtc - 9 };
      if (query.startsWith("from:")) return { items: [older] };
      return { items: replies };
    },
  };
  const [player] = await loadPlayers(db);
  if (!player?.x) throw new Error("Ada has no handle");
  const game = await loadGame(db);
  const work: SyncJob = {
    db,
    reader,
    game,
    player: { ...player, x: player.x },
    limits: nightly(today),
  };
  return { asked, db, work };
}

test("a sync scores posts, new people and conversations, once", async () => {
  const { asked, db, work } = await job(
    [post("2", "sam"), post("1")],
    [from("sam", "7", "2"), from("zoe", "3", "1"), from("Bo", "8", "2")],
  );
  expect(await syncPosts(work)).toEqual({ added: 2, missed: [] });
  expect(await syncReplies(work)).toEqual({ added: 2, missed: [] });
  const board = await loadBoard(db, { from: today, to: today }, today);
  expect(board.players[0]).toMatchObject({
    name: "Ada",
    points: 1 + 2 + 3 + 5,
    actions: { reply: 1, post: 1, "new-person": 1, conversation: 1 },
  });
  expect(asked).toEqual(["to:ada", "from:sam to:ada", "from:zoe to:ada"]);
  expect((await syncPosts(work)).added).toBe(0);
  expect((await syncReplies(work)).added).toBe(0);
  // Nobody is looked up again, not even the regular who earned nothing.
  expect(asked.slice(3)).toEqual(["to:ada"]);
});

test("a post still scores after a reply to it did", async () => {
  const { work } = await job([post("1")], [from("sam", "7", "1")]);
  expect((await syncReplies(work)).added).toBe(1);
  expect((await syncPosts(work)).added).toBe(1);
});

test("nobody's name or handle is stored", async () => {
  const { db, work } = await job([], [from("sam", "7", "2")]);
  await syncReplies(work);
  const entries = await db.prepare("SELECT * FROM entries").all();
  const people = await db.prepare("SELECT * FROM people").all();
  expect(entries.results).toHaveLength(1);
  expect(JSON.stringify([entries.results, people.results])).not.toContain(
    "sam",
  );
});

test("each sync is recorded, with its problems", async () => {
  const { db, work } = await job([], []);
  const now = new Date("2026-01-10T00:20:00Z");
  await recordSync(db, work.player.id, { added: 3, missed: [] }, now);
  await recordSync(db, work.player.id, { added: 0, missed: ["a", "b"] }, now);
  const { results } = await db
    .prepare("SELECT finished_at, added, problem FROM syncs")
    .all();
  const finished_at = now.getTime() / 1000;
  expect(results).toEqual([
    { finished_at, added: 3, problem: null },
    { finished_at, added: 0, problem: "a\nb" },
  ]);
});

test("the sync starts once a day, after the game's own midnight", () => {
  const starts = (timeZone: string) =>
    Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
      isMidnightHour(
        { name: "", timeZone },
        new Date(Date.UTC(2026, 0, 10, hour, 20)),
      ),
    );
  expect(starts("UTC")).toEqual([0]);
  expect(starts("America/Los_Angeles")).toEqual([8]);
  expect(starts("Asia/Kolkata")).toEqual([19]);
});
