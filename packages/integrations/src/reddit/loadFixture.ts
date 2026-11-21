import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const REDDIT_FIXTURE_NAMES = ["about.json", "submitted.json"] as const;

export type RedditFixtureName = (typeof REDDIT_FIXTURE_NAMES)[number];

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

export function loadFixture(name: RedditFixtureName): unknown {
  switch (name) {
    case "about.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "about.json"), "utf8"),
      ) as unknown;
    case "submitted.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "submitted.json"), "utf8"),
      ) as unknown;
    default: {
      const neverName: never = name;
      throw new Error(`unknown reddit fixture: ${String(neverName)}`);
    }
  }
}
