import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { gameConfig } from "../src/game-config.ts";

const root = join(import.meta.dir, "..");
const folder = join(root, "games");

test("two games have nothing with the same name", () => {
  const names = (game: string) => {
    const text = JSON.stringify(gameConfig(game, folder, root));
    return [...text.matchAll(/"(?:name|database_name)":"([^"]+)"/g)].map(
      ([, name]) => name,
    );
  };
  expect(names("one")).toEqual(["one", "one", "one-sync"]);
  expect(names("two")).toEqual(["two", "two", "two-sync"]);
});

test("a game's settings point at this code", () => {
  const { main } = gameConfig("one", folder, root) as { main: string };
  expect(existsSync(join(folder, main))).toBe(true);
});

test("odd names are refused", () => {
  for (const name of ["", "My game", "../x", "1st"]) {
    expect(() => gameConfig(name, folder, root)).toThrow(RangeError);
  }
});
