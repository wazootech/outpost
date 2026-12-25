import { expect, test } from "bun:test";
import { newEntries, type XPage, type XPost, type XReader } from "../src/x.ts";
import { catchUpSince, nightly } from "../src/limits.ts";

const today = "2026-01-10";
const timeZone = "America/Los_Angeles";
const limits = nightly(today);
const at = (time: string) => Date.parse(time) / 1000;

const post = (id: string, fields: Partial<XPost> = {}): XPost => ({
  id,
  createdUtc: at("2026-01-10T18:00:00Z"),
  isReply: false,
  inReplyToUsername: null,
  isRepost: false,
  isPinned: false,
  ...fields,
});
const replyTo = (name: string | null) => ({
  isReply: true,
  inReplyToUsername: name,
});

/** profile makes a reader that can only read posts. */
const profile = (
  posts: (cursor?: string) => Promise<XPage<XPost>>,
): XReader => ({
  posts: (_handle, cursor) => posts(cursor),
  replies: () => Promise.reject(new Error("not used here")),
});

/** reader serves pages in order, and keeps the cursors it was asked for. */
function reader(pages: XPage<XPost>[]) {
  const asked: (string | undefined)[] = [];
  const read = profile(async (cursor) => {
    asked.push(cursor);
    return pages[asked.length - 1] ?? { items: [] };
  });
  return { asked, read };
}

const me = (...stored: string[]) => ({
  handle: "Me",
  timeZone,
  stored: new Set(stored),
});

const ids = async (read: XReader, who = me()) =>
  (await newEntries(who, read, limits)).entries.map(({ postId }) => postId);

test("posts and replies to others score, reposts and self-replies don't", async () => {
  const { read } = reader([
    {
      items: [
        post("15", replyTo("sam")),
        post("14", replyTo("ME")),
        post("13", replyTo(null)),
        post("12", { isRepost: true }),
        post("9"),
      ],
    },
  ]);
  expect((await newEntries(me(), read, limits)).entries).toEqual([
    { date: today, action: "post", postId: "9" },
    { date: today, action: "reply", postId: "15" },
  ]);
});

test("a post's day is the day in the game's time zone", async () => {
  const createdUtc = at("2026-01-10T07:59:00Z");
  const { read } = reader([{ items: [post("1", { createdUtc })] }]);
  const { entries } = await newEntries(me(), read, limits);
  expect(entries[0]?.date).toBe("2026-01-09");
});

test("it stops paying once it reaches a stored post", async () => {
  const { asked, read } = reader([
    { items: [post("3"), post("2")], next: "b" },
    { items: [post("1")] },
  ]);
  expect(await ids(read, me("2"))).toEqual(["3"]);
  expect(asked).toEqual([undefined]);
});

test("it follows pages until the posts are older than 7 days", async () => {
  const edge = { createdUtc: at("2026-01-03T20:00:00Z") };
  const old = { createdUtc: at("2026-01-02T20:00:00Z") };
  const { asked, read } = reader([
    { items: [post("1", { ...old, isPinned: true }), post("9")], next: "b" },
    { items: [post("9"), post("8", edge), post("7", old)], next: "c" },
  ]);
  expect(await ids(read)).toEqual(["8", "9"]);
  expect(asked).toEqual([undefined, "b"]);
});

test("a page of only reposts doesn't end the search", async () => {
  const { read } = reader([
    { items: [post("5", { isRepost: true })], next: "b" },
    { items: [post("4")] },
  ]);
  expect(await ids(read)).toEqual(["4"]);
});

test("one sync stops at the page limit, and says so", async () => {
  let reads = 0;
  const read = profile(async () => {
    reads += 1;
    return { items: [post(String(100 - reads))], next: "more" };
  });
  const { entries, missed } = await newEntries(me(), read, limits);
  expect(entries).toHaveLength(limits.pages);
  expect(reads).toBe(limits.pages);
  expect(missed).toEqual([
    "stopped after 5 pages of posts, so older ones are missing",
  ]);
});

test("a page that only repeats the last one ends the search", async () => {
  const { asked, read } = reader([
    { items: [post("3")], next: "b" },
    { items: [post("3")], next: "c" },
  ]);
  expect(await ids(read)).toEqual(["3"]);
  expect(asked).toEqual([undefined, "b"]);
});

test("a stored pinned post doesn't end the search", async () => {
  const pinned = post("6", { isPinned: true });
  const { read } = reader([
    { items: [pinned, post("5", { isRepost: true })], next: "b" },
    { items: [post("4")] },
  ]);
  expect(await ids(read, me("6"))).toEqual(["4"]);
});

test("a catch-up reads past stored posts, back to its date", async () => {
  const day = (date: string) => ({ createdUtc: at(`${date}T20:00:00Z`) });
  const { asked, read } = reader([
    { items: [post("9"), post("8")], next: "b" },
    { items: [post("5", day("2025-12-20"))], next: "c" },
    {
      items: [post("4", day("2025-12-01")), post("3", day("2025-11-30"))],
      next: "d",
    },
  ]);
  const since = catchUpSince("2025-12-01");
  const { entries, missed } = await newEntries(me("9", "8"), read, since);
  expect(entries.map(({ date }) => date)).toEqual(["2025-12-01", "2025-12-20"]);
  expect(asked).toEqual([undefined, "b", "c"]);
  expect(missed).toEqual([]);
});

test("a catch-up stops when a page only repeats", async () => {
  const page = { items: [post("9")], next: "b" };
  const { asked, read } = reader([page, page, page]);
  await newEntries(me(), read, catchUpSince("2025-12-01"));
  expect(asked).toHaveLength(2);
});
