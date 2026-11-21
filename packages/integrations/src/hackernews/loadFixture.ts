import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HACKERNEWS_FIXTURE_NAMES = [
  "user.json",
  "story.json",
  "comment.json",
] as const;

export type HackernewsFixtureName = (typeof HACKERNEWS_FIXTURE_NAMES)[number];

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

export function hackernewsFixturePath(name: HackernewsFixtureName): string {
  switch (name) {
    case "user.json":
      return join(fixturesDir, "user.json");
    case "story.json":
      return join(fixturesDir, "story.json");
    case "comment.json":
      return join(fixturesDir, "comment.json");
    default: {
      const unexpected: never = name;
      throw new Error(`unknown hackernews fixture: ${String(unexpected)}`);
    }
  }
}

export function loadFixture(name: HackernewsFixtureName): unknown {
  switch (name) {
    case "user.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "user.json"), "utf8"),
      ) as unknown;
    case "story.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "story.json"), "utf8"),
      ) as unknown;
    case "comment.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "comment.json"), "utf8"),
      ) as unknown;
    default: {
      const unexpected: never = name;
      throw new Error(`unknown hackernews fixture: ${String(unexpected)}`);
    }
  }
}
