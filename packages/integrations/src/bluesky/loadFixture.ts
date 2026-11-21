import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const BLUESKY_FIXTURE_NAMES = [
  "profile.json",
  "feed.json",
  "reply.json",
] as const;

export type BlueskyFixtureName = (typeof BLUESKY_FIXTURE_NAMES)[number];

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

export function blueskyFixturePath(name: BlueskyFixtureName): string {
  switch (name) {
    case "profile.json":
      return join(fixturesDir, "profile.json");
    case "feed.json":
      return join(fixturesDir, "feed.json");
    case "reply.json":
      return join(fixturesDir, "reply.json");
    default: {
      const unexpected: never = name;
      throw new Error(`unknown bluesky fixture: ${String(unexpected)}`);
    }
  }
}

export function loadFixture(name: BlueskyFixtureName): unknown {
  switch (name) {
    case "profile.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "profile.json"), "utf8"),
      ) as unknown;
    case "feed.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "feed.json"), "utf8"),
      ) as unknown;
    case "reply.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "reply.json"), "utf8"),
      ) as unknown;
    default: {
      const unexpected: never = name;
      throw new Error(`unknown bluesky fixture: ${String(unexpected)}`);
    }
  }
}
