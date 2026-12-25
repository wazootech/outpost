import { join, relative } from "node:path";

/**
 * gameConfig gives the Wrangler settings for one more game. Its own names give
 * it its own Worker, database and sync, so games share only this code.
 */
export function gameConfig(name: string, folder: string, root: string): object {
  if (!/^[a-z][a-z0-9-]{1,50}$/.test(name)) {
    throw new RangeError("Use lowercase letters, numbers and dashes");
  }
  const from = (path: string) =>
    relative(folder, join(root, path)).replaceAll("\\", "/");
  return {
    $schema: from("node_modules/wrangler/config-schema.json"),
    name,
    main: from("src/worker.ts"),
    compatibility_date: "2026-12-01",
    compatibility_flags: ["nodejs_compat"],
    // Lets the code import its styles, icon and fonts. Workers static assets would
    // hide who signed in.
    rules: [
      { type: "Text", globs: ["**/*.css", "**/*.svg"], fallthrough: true },
      { type: "Data", globs: ["**/*.woff2"], fallthrough: true },
    ],
    // No ID: the first deploy creates the database and adds it here.
    d1_databases: [
      {
        binding: "DB",
        database_name: name,
        migrations_dir: from("migrations"),
      },
    ],
    workflows: [
      { binding: "SYNC", name: `${name}-sync`, class_name: "SyncWorkflow" },
    ],
    triggers: { crons: ["20 * * * *"] },
    observability: { enabled: true },
  };
}
