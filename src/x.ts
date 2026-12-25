import { dateIn } from "./dates.ts";
import type { Entry } from "./game.ts";
import type { Limits } from "./limits.ts";

/** XPost is one post, reply or repost on a player's X profile. */
export interface XPost {
  id: string;
  /** When it was posted, in seconds since 1970. */
  createdUtc: number;
  isReply: boolean;
  /** Who it answers. Null when it isn't a reply, or X doesn't say. */
  inReplyToUsername: string | null;
  isRepost: boolean;
  /** Pinned posts come first, whatever their age. */
  isPinned: boolean;
}

/** XReply is somebody's reply to a player. */
export interface XReply {
  authorId: string;
  /** The author's handle. Never store it: they didn't join. */
  author: string;
  /** When it was posted, in seconds since 1970. */
  createdUtc: number;
  /** ID of the post it answers. Null when X doesn't say. */
  answers: string | null;
}

/** XPage is one page of results, newest first. */
export interface XPage<T> {
  items: T[];
  /** Where the next page starts. Left out on the last page. */
  next?: string;
}

/** XReader reads X. Each call reads one page and may cost money. */
export interface XReader {
  /** posts reads a profile. */
  posts(handle: string, cursor?: string): Promise<XPage<XPost>>;
  /** replies searches with X's own operators, such as `to:somebody`. */
  replies(query: string, cursor?: string): Promise<XPage<XReply>>;
}

/** Found is what a read gave, and what it had to leave out. */
export interface Found {
  entries: Entry[];
  /** Says which limit was reached. Empty when nothing was left out. */
  missed: string[];
}

/** Profile is the player whose posts newEntries reads. */
export interface Profile {
  handle: string;
  timeZone: string;
  /** IDs of the posts that are stored already. */
  stored: ReadonlySet<string>;
}

/**
 * newEntries reads a player's profile and gives an entry for each post and
 * reply that isn't stored yet, oldest first. It stops at the first page that is
 * too old, has nothing new, or ends with a stored post. A catch-up reads on past
 * stored posts.
 */
export async function newEntries(
  { handle, timeZone, stored }: Profile,
  reader: XReader,
  { oldest, pages, catchUp }: Limits,
): Promise<Found> {
  const dateOf = (post: XPost) =>
    dateIn(timeZone, new Date(post.createdUtc * 1000));
  const found = new Map<string, Entry>();
  const seen = new Set<string>();
  let cursor: string | undefined;
  let done = false;
  for (let page = 0; page < pages && !done; page += 1) {
    const { items: posts, next } = await reader.posts(handle, cursor);
    const scored = posts.filter((post) => actionOf(post, handle));
    const recent = scored.filter((post) => dateOf(post) >= oldest);
    const fresh = recent.filter(({ id }) => !stored.has(id) && !found.has(id));
    for (const post of fresh) {
      const action = actionOf(post, handle) ?? "post";
      found.set(post.id, { date: dateOf(post), action, postId: post.id });
    }
    const timeline = posts.filter((post) => !post.isPinned);
    const tooOld = timeline.some((post) => dateOf(post) < oldest);
    const last = recent.filter((post) => !post.isPinned).at(-1);
    const caughtUp =
      last !== undefined && (fresh.length === 0 || stored.has(last.id));
    const repeated = posts.every(({ id }) => seen.has(id));
    for (const { id } of posts) seen.add(id);
    done = next === undefined || repeated || tooOld || (caughtUp && !catchUp);
    cursor = next;
  }
  const entries = [...found]
    .sort(([a], [b]) => (BigInt(a) < BigInt(b) ? -1 : 1))
    .map(([, entry]) => entry);
  const missed = `stopped after ${pages} pages of posts, so older ones are missing`;
  return { entries, missed: done ? [] : [missed] };
}

/**
 * actionOf names the action a post scores as. Reposts score nothing, and
 * neither do replies to yourself, which only continue a thread.
 */
function actionOf(post: XPost, handle: string): string | undefined {
  if (post.isRepost) return undefined;
  if (!post.isReply) return "post";
  const other = post.inReplyToUsername?.toLowerCase();
  return other && other !== handle.toLowerCase() ? "reply" : undefined;
}
