import type { XPage, XPost, XReply } from "./x.ts";
import { type Fields, isFields } from "./fields.ts";

/** parsePosts gets a page of a profile out of a finished run, or throws. */
export function parsePosts(run: Fields): XPage<XPost> {
  return parsePage(run, "tweets", (post) => {
    const { id, createdUtc, isReply, inReplyToUsername, text } = post;
    if (!isId(id) || !isTime(createdUtc) || typeof isReply !== "boolean") {
      throw new Error("Monid: a post has no ID, time or reply mark");
    }
    return {
      id,
      createdUtc,
      isReply,
      inReplyToUsername:
        typeof inReplyToUsername === "string" ? inReplyToUsername : null,
      isRepost: isFields(post.retweetedPost) || String(text).startsWith("RT @"),
      isPinned: post.isPinned === true,
    };
  });
}

/** parseReplies gets a page of search results out of a finished run, or throws. */
export function parseReplies(run: Fields): XPage<XReply> {
  return parsePage(run, "items", (reply) => {
    const { authorId, authorUsername, createdUtc, inReplyToId } = reply;
    if (
      !isId(authorId) ||
      typeof authorUsername !== "string" ||
      !isTime(createdUtc)
    ) {
      throw new Error("Monid: a reply has no author or time");
    }
    return {
      authorId,
      author: authorUsername,
      createdUtc,
      answers: isId(inReplyToId) ? inReplyToId : null,
    };
  });
}

function parsePage<T>(
  run: Fields,
  list: string,
  parse: (item: Fields) => T,
): XPage<T> {
  const data = isFields(run.output) ? run.output.data : undefined;
  if (run.status !== "COMPLETED" || !isFields(data)) {
    const { status, errorCode, reason, message, providerResponse } = run;
    const why = { status, errorCode, reason, message, providerResponse };
    throw new Error(`Monid: the read failed: ${JSON.stringify(why)}`);
  }
  const { [list]: items, nextCursor } = data;
  if (!Array.isArray(items)) throw new Error("Monid: no list of posts");
  return {
    items: items.map((item: unknown) => parse(isFields(item) ? item : {})),
    ...(typeof nextCursor === "string" && { next: nextCursor }),
  };
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^\d+$/.test(value);
}

function isTime(value: unknown): value is number {
  return typeof value === "number";
}
