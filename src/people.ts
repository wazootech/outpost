import { createHash } from "node:crypto";
import type { XReader, XReply } from "./x.ts";
import { messageOf } from "./fields.ts";

/** AT_ONCE is how many people are looked up at the same time. */
const AT_ONCE = 4;

/** FULL_PAGE is about how many replies one page of a search holds. */
const FULL_PAGE = 18;

/**
 * lookUp finds out who is new, from each person's first reply. It looks up at
 * most `most` people.
 */
export async function lookUp(
  reader: XReader,
  handle: string,
  replies: XReply[],
  most: number,
): Promise<{ isNew: Map<string, boolean>; missed: string[] }> {
  const first = new Map<string, XReply>();
  for (const reply of replies) {
    if (!first.has(whoIs(reply))) first.set(whoIs(reply), reply);
  }
  const queue = [...first].slice(0, most);
  const isNew = new Map<string, boolean>();
  let problem = "";
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [who, reply] = next;
      try {
        isNew.set(who, !(await repliedBefore(reader, handle, reply)));
      } catch (error) {
        problem = ` (${messageOf(error)})`;
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  const left = first.size - isNew.size;
  const missed = `${left} people were not looked up${problem}`;
  return { isNew, missed: left > 0 ? [missed] : [] };
}

/**
 * repliedBefore asks X whether somebody replied before this reply. It reads
 * their newest page of replies, because Monid's source refuses a date here. A
 * full page means a regular, whose older replies may not be on it.
 */
async function repliedBefore(
  reader: XReader,
  handle: string,
  { author, authorId, createdUtc }: XReply,
): Promise<boolean> {
  const { items } = await reader.replies(`from:${author} to:${handle}`);
  const theirs = items.filter((item) => item.authorId === authorId);
  return (
    theirs.length >= FULL_PAGE ||
    theirs.some((item) => item.createdUtc < createdUtc)
  );
}

/** whoIs tells people apart in the database without writing their name. */
export function whoIs({ authorId }: XReply): string {
  return createHash("sha256")
    .update(`x:${authorId}`)
    .digest("hex")
    .slice(0, 12);
}
