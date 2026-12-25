import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { dateIn } from "./dates.ts";
import type { Env } from "./env.ts";
import { messageOf } from "./fields.ts";
import { loadGame, loadPlayers, type Player } from "./game.ts";
import { catchUpSince, nightly } from "./limits.ts";
import { monidReader } from "./monid.ts";
import {
  recordSync,
  type SyncJob,
  type Synced,
  syncPosts,
  syncReplies,
} from "./sync.ts";

/** SyncParams is what a sync is started with. */
export interface SyncParams {
  /** Catch up from this date. Left out, it reads the last days. */
  since?: string;
}

/** One retry, after a pause: each try may be paid for again. */
const RETRY = {
  retries: { limit: 1, delay: "5 minutes", backoff: "constant" },
  timeout: "30 minutes",
} as const;

/**
 * SyncWorkflow stores what every player with a handle did on X. Posts and
 * replies are separate steps, so a problem with one player or one step keeps
 * everything else.
 */
export class SyncWorkflow extends WorkflowEntrypoint<Env, SyncParams> {
  override async run(
    event: Readonly<WorkflowEvent<SyncParams>>,
    step: WorkflowStep,
  ): Promise<void> {
    const { DB: db, MONID_API_KEY: key } = this.env;
    const [game, players] = await step.do("read the game", async () =>
      Promise.all([loadGame(db), loadPlayers(db)]),
    );
    const today = dateIn(game.timeZone, event.timestamp);
    const { since } = event.payload;
    const limits = since ? catchUpSince(since) : nightly(today);
    for (const player of players.filter(hasHandle)) {
      const total: Synced = { added: 0, missed: [] };
      const run = async (
        name: string,
        sync: (job: SyncJob) => Promise<Synced>,
      ) => {
        try {
          const { added, missed } = await step.do(
            `${name} of player ${player.id}`,
            RETRY,
            async () => {
              if (!key) throw new NonRetryableError("MONID_API_KEY is not set");
              const reader = monidReader({ key, fetch: send, wait });
              return sync({ db, reader, game, player, limits });
            },
          );
          total.added += added;
          total.missed.push(...missed);
        } catch (error) {
          total.missed.push(`${name}: ${messageOf(error)}`);
        }
      };
      await run("posts", syncPosts);
      await run("replies", syncReplies);
      await step.do(`record player ${player.id}`, () =>
        recordSync(db, player.id, total, new Date()),
      );
    }
  }
}

function hasHandle(player: Player): player is Player & { x: string } {
  return player.x !== null;
}

const send = (url: string, init: RequestInit) => fetch(url, init);

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
