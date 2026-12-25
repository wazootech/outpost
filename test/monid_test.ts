import { expect, test } from "bun:test";
import { MAX_COST, monidReader } from "../src/monid.ts";

const tweet = {
  id: "7",
  createdUtc: 1768000000,
  isReply: false,
  inReplyToUsername: null,
  isPinned: true,
  retweetedPost: null,
  text: "hello",
};
const done = (tweets: unknown, nextCursor: string | null = null) => ({
  status: "COMPLETED",
  output: { data: { tweets, nextCursor } },
});

const headersOf = ({ headers }: RequestInit) =>
  new Headers(headers as Record<string, string>);

/** monid answers each request with the next of `answers`. */
function monid(...answers: unknown[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const reader = monidReader({
    key: "test-key",
    wait: async () => {},
    fetch: async (url, init) => {
      requests.push({ url, init });
      const answer = answers[requests.length - 1];
      if (answer instanceof Error) throw answer;
      return Response.json(answer);
    },
  });
  return { read: reader.posts, reader, requests };
}

test("a page is read, with a cost limit and the key", async () => {
  const { read, requests } = monid(done([tweet], "next"));
  expect(await read("me", "cur")).toEqual({
    items: [
      {
        id: "7",
        createdUtc: 1768000000,
        isReply: false,
        inReplyToUsername: null,
        isRepost: false,
        isPinned: true,
      },
    ],
    next: "next",
  });
  const { url, init } = requests[0]!;
  expect(url).toBe("https://api.monid.ai/v1/run");
  expect(headersOf(init).get("authorization")).toBe("Bearer test-key");
  const body = JSON.parse(String(init.body));
  expect(body.maxCost).toBe(MAX_COST);
  expect(body.input.body).toEqual({
    handle: "me",
    cursor: "cur",
    route: "getxapi",
    max_cost_usd: MAX_COST,
  });
});

test("a repost is marked, with or without its original", async () => {
  const { read } = monid(
    done([
      { ...tweet, retweetedPost: { id: "1" } },
      { ...tweet, text: "RT @sam: hi" },
    ]),
  );
  const { items, next } = await read("me");
  expect(items.map(({ isRepost }) => isRepost)).toEqual([true, true]);
  expect(next).toBeUndefined();
});

test("a slow run is polled until it is done", async () => {
  const running = { runId: "r1", status: "RUNNING" };
  const ready = { ...running, status: "READY" };
  const { read, requests } = monid(ready, running, done([tweet]));
  expect((await read("me")).items).toHaveLength(1);
  expect(requests[2]?.url).toBe("https://api.monid.ai/v1/runs/r1");
});

test("it stops waiting for a run that never ends", async () => {
  const running = { runId: "r1", status: "RUNNING" };
  const { read, requests } = monid(...Array(60).fill(running));
  await expect(read("me")).rejects.toThrow("RUNNING");
  expect(requests).toHaveLength(41);
});

test("a dropped connection is retried without paying twice", async () => {
  const { read, requests } = monid(new Error("reset"), done([]));
  await read("me");
  const keys = requests.map(({ init }) =>
    headersOf(init).get("idempotency-key"),
  );
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]!);
});

test("it gives up after three dropped connections", async () => {
  const reset = new Error("reset");
  const { read, requests } = monid(reset, reset, reset, done([]));
  await expect(read("me")).rejects.toThrow("Monid: reset");
  expect(requests).toHaveLength(3);
});

test.each([
  [{ status: "BLOCKED", reason: "insufficient balance" }, "insufficient"],
  [{ errorCode: "MAX_COST_EXCEEDED" }, "MAX_COST_EXCEEDED"],
  [{ ...done([tweet]), status: "FAILED" }, "FAILED"],
  [{ status: "COMPLETED", output: null }, "the read failed"],
  [done("nope"), "no list of posts"],
  [done([{ ...tweet, id: 7 }]), "a post has no ID"],
])("%j is refused", async (answer, problem) => {
  await expect(monid(answer).read("me")).rejects.toThrow(problem);
});

const reply = {
  authorId: "11",
  authorUsername: "sam",
  createdUtc: 1768000000,
  inReplyToId: "7",
};
const found = (items: unknown) => ({
  status: "COMPLETED",
  output: { data: { items, nextCursor: null } },
});

test("a search is read, with the same cost limit", async () => {
  const { reader, requests } = monid(
    found([reply, { ...reply, inReplyToId: null }]),
  );
  const sam = { authorId: "11", author: "sam", createdUtc: 1768000000 };
  expect(await reader.replies("to:me", "cur")).toEqual({
    items: [
      { ...sam, answers: "7" },
      { ...sam, answers: null },
    ],
  });
  const body = JSON.parse(String(requests[0]?.init.body));
  expect(body).toMatchObject({
    endpoint: "/twitter.search",
    maxCost: MAX_COST,
  });
  expect(body.input.body).toEqual({
    query: "to:me",
    cursor: "cur",
    route: "search1api",
    max_cost_usd: MAX_COST,
  });
});

test("a reply without an author is refused", async () => {
  const { reader } = monid(found([{ ...reply, authorId: undefined }]));
  await expect(reader.replies("to:me")).rejects.toThrow("no author or time");
});

const failed = (httpStatus: number) => ({
  status: "COMPLETED",
  output: null,
  providerResponse: { httpStatus, error: { error: "all providers failed" } },
});

test("a failed source is tried again, as a new run", async () => {
  const { reader, requests } = monid(failed(502), found([reply]));
  expect((await reader.replies("to:me")).items).toHaveLength(1);
  const keys = requests.map(({ init }) =>
    headersOf(init).get("idempotency-key"),
  );
  expect(new Set(keys).size).toBe(2);
});

test("after three failures it says why", async () => {
  const bad = failed(502);
  const { reader, requests } = monid(bad, bad, bad, found([reply]));
  await expect(reader.replies("to:me")).rejects.toThrow("all providers failed");
  expect(requests).toHaveLength(3);
});

test("a refused search is not tried again", async () => {
  const { reader, requests } = monid(failed(400), found([reply]));
  await expect(reader.replies("to:me")).rejects.toThrow("400");
  expect(requests).toHaveLength(1);
});
