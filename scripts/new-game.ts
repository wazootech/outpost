/** Writes the settings of a new game: `bun run new-game my-game`. */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gameConfig } from "../src/game-config.ts";

const root = join(import.meta.dir, "..");
const folder = join(root, "games");
const name = Bun.argv[2] ?? "";
const file = join(folder, `${name}.jsonc`);

try {
  const config = gameConfig(name, folder, root);
  if (existsSync(file)) throw new Error("There is a game with this name");
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`Wrote games/${name}.jsonc. Next: docs/hosting.md`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
