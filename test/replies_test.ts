import { expect, test } from "bun:test";
import type { Entry } from "../src/game.ts";
import { nightly } from "../src/limits.ts";
import { newReplyEntries } from "../src/replies.ts";
import type { XPage, XReader, XReply } from "../src/x.ts";

const today = "2026-01-10";
const limits = nightly(today);
const at = (time: string) => Date.parse(time) / 1000;

const from = (author: string, fields: Partial<XReply> = {}): XReply => ({
  author,
  authorId: String(BigInt(`0x${Buffer.from(author).toString("hex")}`)),
  createdUtc: at("2026-01-10T18:00:00Z"),
  answers: "1",
  ...fields,
});
const wrote = (action: string, id: string): Entry => ({
  date: today,
  action,
  postId: id,
});

/** reader serves pages of replies, and `before` to every history search. */
function reader(pages: XPage<XReply>[], before: XReply[] = []) {
  const history: string[] = [];
  let page = 0;
  const x: XReader = {
    posts: () => Promise.reject(new Error("not used here")),
    replies: async (query) => {
      if (query === "to:me") return pages[page++] ?? { items: [] };
      history.push(query);
      return { items: before };
    },
  };
  return { history, x };
}

/** find works from a log, as the database would give it. */
const find = (x: XReader, log: Entry[] = []) => {
  const about = (action: string) => log.filter((e) => e.action === action);
  return newReplyEntries(x, {
    handle: "me",
    timeZone: "America/Los_Angeles",
    written: new Set(about("reply").map(({ postId }) => postId ?? "")),
    talked: new Set(
      about("conversation").map(({ who, date }) => `${who} ${date}`),
    ),
    known: new Set(log.flatMap(({ who }) => who ?? [])),
    players: ["me", "Mate"],
    limits,
  });
};
const run = async (x: XReader, log?: Entry[]) => (await find(x, log)).entries;
const actions = (entries: Entry[]) => entries.map(({ action }) => action);

test("a first reply is a new person, linked to the player's own post", async () => {
  const { history, x } = reader([{ items: [from("sam")] }]);
  const entries = await run(x, [wrote("post", "1")]);
  expect(entries).toEqual([
    {
      date: today,
      action: "new-person",
      postId: "1",
      who: expect.stringMatching(/^[0-9a-f]{12}$/),
    },
  ]);
  expect(history).toEqual(["from:sam to:me"]);
  expect(JSON.stringify(entries)).not.toContain("sam");
});

test("somebody who replied before is not new", async () => {
  const old = { createdUtc: at("2025-06-01T00:00:00Z") };
  const known = reader([{ items: [from("sam")] }], [from("sam", old)]);
  expect(await run(known.x)).toEqual([]);
  const other = reader([{ items: [from("sam")] }], [from("alex", old)]);
  expect(actions(await run(other.x))).toEqual(["new-person"]);
  const same = reader([{ items: [from("sam")] }], [from("sam")]);
  expect(actions(await run(same.x))).toEqual(["new-person"]);
  const regular = reader(
    [{ items: [from("sam")] }],
    Array(20).fill(from("sam")),
  );
  expect(await run(regular.x)).toEqual([]);
});

test("an answer to the player's reply is a conversation, once a day", async () => {
  const early = { createdUtc: at("2026-01-09T18:00:00Z") };
  const { x } = reader([
    { items: [from("sam"), from("sam"), from("sam", early)] },
  ]);
  const entries = await run(x, [wrote("reply", "1")]);
  expect(entries.map(({ date, action }) => `${date} ${action}`)).toEqual([
    "2026-01-09 new-person",
    "2026-01-09 conversation",
    "2026-01-10 conversation",
  ]);
});

test("a second sync adds nothing and looks nobody up", async () => {
  const log = [wrote("reply", "1")];
  const pages = [{ items: [from("sam")] }];
  log.push(...(await run(reader(pages).x, log)));
  expect(log).toHaveLength(3);
  const again = reader(pages);
  expect(await run(again.x, log)).toEqual([]);
  expect(again.history).toEqual([]);
});

test("bots, other players, the player and odd replies don't count", async () => {
  const { history, x } = reader([
    {
      items: [
        from("Grok"),
        from("mate"),
        from("ME"),
        from("sam", { answers: null }),
        from("alex", { createdUtc: at("2026-01-02T20:00:00Z") }),
      ],
    },
  ]);
  expect(await run(x, [wrote("reply", "1")])).toEqual([]);
  expect(history).toEqual([]);
});

test("it reads pages until the replies are too old", async () => {
  const old = { createdUtc: at("2026-01-02T20:00:00Z") };
  const { x } = reader([
    { items: [from("sam")], next: "b" },
    { items: [from("alex"), from("zoe", old)], next: "c" },
    { items: [from("bob")] },
  ]);
  expect(await run(x)).toHaveLength(2);
});

test("people past the limit wait for the next sync", async () => {
  const items = Array.from({ length: limits.people + 1 }, (_, n) =>
    from("x", {
      author: `p${n}`,
      authorId: String(n),
      createdUtc: at("2026-01-10T18:00:00Z") + n,
    }),
  );
  const log = [wrote("reply", "1")];
  const { entries: first, missed } = await find(reader([{ items }]).x, log);
  expect(missed).toEqual(["1 people were not looked up"]);
  expect(first).toHaveLength(limits.people * 2);
  const second = await run(reader([{ items }]).x, [...log, ...first]);
  expect(actions(second)).toEqual(["new-person", "conversation"]);
});

test("a failed lookup leaves only that person for later", async () => {
  const { x } = reader([{ items: [from("sam"), from("alex")] }]);
  const failing: XReader = {
    ...x,
    replies: (query, cursor) =>
      query.startsWith("from:sam")
        ? Promise.reject(new Error("down"))
        : x.replies(query, cursor),
  };
  const { entries, missed } = await find(failing, [wrote("reply", "1")]);
  expect(actions(entries)).toEqual(["new-person", "conversation"]);
  expect(missed).toEqual(["1 people were not looked up (down)"]);
});

test("it says when it stops at the page limit", async () => {
  const page = { items: [from("sam")], next: "more" };
  const { missed } = await find(reader(Array(9).fill(page)).x);
  expect(missed).toEqual([
    "stopped after 5 pages of replies, so older ones are missing",
  ]);
});
