import type { SyncParams } from "./sync-workflow.ts";

/** Env is what a deployment gives the code: its own database, clock and keys. */
export interface Env {
  DB: D1Database;
  SYNC: Workflow<SyncParams>;
  /** Who runs the game: sign-in addresses, separated by commas. */
  HOST_EMAIL?: string;
  /** Pays for reading X. Without it nothing is read. */
  MONID_API_KEY?: string;
}
