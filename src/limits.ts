import { addDays } from "./dates.ts";

/** Limits is how far back a sync reads, and how much it may cost. */
export interface Limits {
  /** Older posts and replies are left out. */
  oldest: string;
  /** Pages of posts, and as many of replies, for one player. */
  pages: number;
  /** People to look up for one player. */
  people: number;
  /** True reads on past stored posts, to fill gaps before them. */
  catchUp: boolean;
}

/** nightly is for the sync that runs every night. */
export function nightly(today: string): Limits {
  return { oldest: addDays(today, -7), pages: 5, people: 10, catchUp: false };
}

/** catchUpSince reads everything from a date on. Only for a run by hand. */
export function catchUpSince(oldest: string): Limits {
  return { oldest, pages: 80, people: 200, catchUp: true };
}
