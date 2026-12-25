import { dateIn } from "./dates.ts";
import type { Env } from "./env.ts";
import { loadGame } from "./game.ts";
import { isMidnightHour } from "./sync.ts";

export { SyncWorkflow } from "./sync-workflow.ts";

export default {
  fetch: () => new Response("Not found", { status: 404 }),

  /** Ticks every hour, and starts the sync just after the game's midnight. */
  async scheduled({ scheduledTime }, env) {
    const now = new Date(scheduledTime);
    const game = await loadGame(env.DB);
    if (!isMidnightHour(game, now)) return;
    // The ID stops a second sync on the same day.
    await env.SYNC.create({ id: `nightly-${dateIn(game.timeZone, now)}` });
  },
} satisfies ExportedHandler<Env>;
