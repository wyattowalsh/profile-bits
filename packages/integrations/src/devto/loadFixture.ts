import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const DEVTO_FIXTURE_NAMES = [
  "user.json",
  "article.json",
  "articles.json",
] as const;

export type DevtoFixtureName = (typeof DEVTO_FIXTURE_NAMES)[number];

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

export function devtoFixturePath(name: DevtoFixtureName): string {
  switch (name) {
    case "user.json":
      return join(fixturesDir, "user.json");
    case "article.json":
      return join(fixturesDir, "article.json");
    case "articles.json":
      return join(fixturesDir, "articles.json");
    default: {
      const unexpected: never = name;
      throw new Error(`unknown devto fixture: ${String(unexpected)}`);
    }
  }
}

export function loadFixture(name: DevtoFixtureName): unknown {
  switch (name) {
    case "user.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "user.json"), "utf8"),
      ) as unknown;
    case "article.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "article.json"), "utf8"),
      ) as unknown;
    case "articles.json":
      return JSON.parse(
        readFileSync(join(fixturesDir, "articles.json"), "utf8"),
      ) as unknown;
    default: {
      const unexpected: never = name;
      throw new Error(`unknown devto fixture: ${String(unexpected)}`);
    }
  }
}
