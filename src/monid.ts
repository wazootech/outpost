import type { XReader } from "./x.ts";
import { parsePosts, parseReplies } from "./x-parse.ts";
import { type Fields, isFields, messageOf } from "./fields.ts";

/** MAX_COST is the most that one page may cost, in US dollars. */
export const MAX_COST = 0.0006;

const API = "https://api.monid.ai/v1";
const TRIES = 3;
const MAX_POLLS = 40;

/** MonidOptions is what monidReader needs from outside. */
export interface MonidOptions {
  key: string;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  wait: (milliseconds: number) => Promise<unknown>;
}

/** monidReader reads X through Monid (https://monid.ai/docs). */
export function monidReader(options: MonidOptions): XReader {
  return {
    posts: async (handle, cursor) => {
      // This route says who a reply answers. The cheaper ones don't.
      const input = { handle, route: "getxapi", cursor };
      return parsePosts(await run(options, "/twitter.user_tweets", input));
    },
    replies: async (query, cursor) => {
      const input = { query, route: "search1api", cursor };
      return parseReplies(await run(options, "/twitter.search", input));
    },
  };
}

/** run reads one page. It tries again when the source fails, which is free. */
async function run(
  options: MonidOptions,
  endpoint: string,
  input: Fields,
): Promise<Fields> {
  for (let attempt = 1; ; attempt += 1) {
    const state = await runOnce(options, endpoint, input);
    if (!sourceFailed(state) || attempt === TRIES) return state;
    await options.wait(5000 * attempt);
  }
}

/** runOnce starts a run and waits until it is finished. */
async function runOnce(
  options: MonidOptions,
  endpoint: string,
  input: Fields,
): Promise<Fields> {
  const body = {
    provider: "anyapi",
    endpoint,
    input: { body: { ...input, max_cost_usd: MAX_COST } },
    maxCost: MAX_COST,
    tag: "outpost",
  };
  let state = await call(options, "/run", {
    method: "POST",
    body: JSON.stringify(body),
    // The same key on every try, so a retry is never paid for twice.
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
  for (let poll = 0; isRunning(state) && poll < MAX_POLLS; poll += 1) {
    await options.wait(3000);
    state = await call(options, `/runs/${String(state.runId)}`, {});
  }
  return state;
}

async function call(
  { key, fetch, wait }: MonidOptions,
  path: string,
  init: RequestInit,
): Promise<Fields> {
  const headers = {
    ...(init.headers as Record<string, string>),
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`${API}${path}`, { ...init, headers });
      const value: unknown = await response.json();
      if (isFields(value)) return { httpStatus: response.status, ...value };
      throw new Error(`unexpected answer (HTTP ${response.status})`);
    } catch (error) {
      if (attempt === TRIES) {
        throw new Error(`Monid: ${messageOf(error)}`, { cause: error });
      }
      await wait(1000 * attempt);
    }
  }
}

function sourceFailed({ providerResponse }: Fields): boolean {
  return (
    isFields(providerResponse) && Number(providerResponse.httpStatus) >= 500
  );
}

function isRunning({ status }: Fields): boolean {
  return status === "READY" || status === "RUNNING";
}
