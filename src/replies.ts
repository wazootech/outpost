import { dateIn } from "./dates.ts";
import type { Entry } from "./game.ts";
import type { Limits } from "./limits.ts";
import { lookUp, whoIs } from "./people.ts";
import type { Found, XReader, XReply } from "./x.ts";

/** BOTS are accounts that answer anybody, so they are not people to meet. */
const BOTS = ["grok"];

/** ReplyOptions is what newReplyEntries works from. */
export interface ReplyOptions {
  handle: string;
  timeZone: string;
  /** IDs of the replies that the player wrote. */
  written: ReadonlySet<string>;
  /** Conversations that are stored already, as `who date`. */
  talked: ReadonlySet<string>;
  /** Everyone who is known not to be new. */
  known: ReadonlySet<string>;
  /** Handles of all players. Talking to each other doesn't score. */
  players: string[];
  limits: Limits;
}

/** FoundReplies is what newReplyEntries gives. */
export interface FoundReplies extends Found {
  /** Everyone who was looked up. None of them is new from now on. */
  met: string[];
}

/**
 * newReplyEntries gives the entries that other people's replies earn a player:
 *
 * - `conversation` when somebody answers a reply the player wrote, so at least
 *   three messages went back and forth. Once a day for each person.
 * - `new-person` when somebody replies to the player for the first time.
 */
export async function newReplyEntries(
  reader: XReader,
  options: ReplyOptions,
): Promise<FoundReplies> {
  const { handle, written, timeZone } = options;
  const { replies, missed } = await recentReplies(reader, options);
  const talked = new Set(options.talked);
  const known = new Set(options.known);
  const people = await lookUp(
    reader,
    handle,
    replies.filter((reply) => !known.has(whoIs(reply))),
    options.limits.people,
  );
  const entries: Entry[] = [];
  for (const reply of replies) {
    const who = whoIs(reply);
    const date = dateOf(reply, timeZone);
    const postId = reply.answers ?? "";
    const add = (action: string) => entries.push({ date, action, postId, who });
    if (!known.has(who)) {
      const isNew = people.isNew.get(who);
      // The next sync gets to the people that are left.
      if (isNew === undefined) continue;
      known.add(who);
      if (isNew) add("new-person");
    }
    const day = `${who} ${date}`;
    if (written.has(postId) && !talked.has(day)) {
      talked.add(day);
      add("conversation");
    }
  }
  const met = [...people.isNew.keys()];
  return { entries, missed: [...missed, ...people.missed], met };
}

/** recentReplies reads the replies of the last days, oldest first. */
async function recentReplies(
  reader: XReader,
  { handle, timeZone, players, limits: { oldest, pages } }: ReplyOptions,
): Promise<{ replies: XReply[]; missed: string[] }> {
  const skip = new Set(
    [handle, ...players, ...BOTS].map((name) => name.toLowerCase()),
  );
  const found: XReply[] = [];
  let cursor: string | undefined;
  let done = false;
  for (let page = 0; page < pages && !done; page += 1) {
    const { items, next } = await reader.replies(`to:${handle}`, cursor);
    found.push(...items);
    const tooOld = items.some((reply) => dateOf(reply, timeZone) < oldest);
    done = next === undefined || items.length === 0 || tooOld;
    cursor = next;
  }
  const replies = found
    .filter(
      (reply) => reply.answers !== null && dateOf(reply, timeZone) >= oldest,
    )
    .filter((reply) => !skip.has(reply.author.toLowerCase()))
    .sort((a, b) => a.createdUtc - b.createdUtc);
  const missed = `stopped after ${pages} pages of replies, so older ones are missing`;
  return { replies, missed: done ? [] : [missed] };
}

function dateOf({ createdUtc }: XReply, timeZone: string): string {
  return dateIn(timeZone, new Date(createdUtc * 1000));
}
