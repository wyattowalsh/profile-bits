import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { REDDIT_PACK_DEFAULT_WIDGETS } from "../../../core/src/catalog/reddit.ts";
import {
  deriveIntegrationUnion,
  REDDIT_BITS_USED,
  redditPlugin,
} from "./plugin.js";

const PACK_DIR = fileURLToPath(new URL(".", import.meta.url));

function sourceOf(dir: string): string {
  const parts: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name.endsWith(".test.ts")) {
      continue;
    }
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      parts.push(sourceOf(path));
      continue;
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) {
      parts.push(readFileSync(path, "utf8"));
    }
  }
  return parts.join("\n");
}

describe("redditPlugin pack registry", () => {
  it("registers reddit-karma and opt-in reddit-posts", () => {
    expect(redditPlugin.id).toBe("reddit");
    expect(redditPlugin.widgets).toEqual(["reddit-karma", "reddit-posts"]);
    expect(redditPlugin.integrations).toEqual(["reddit"]);
    expect(redditPlugin.defaults.widgets).toEqual(["reddit-karma"]);
    expect(redditPlugin.defaults.widgets).toEqual([
      ...REDDIT_PACK_DEFAULT_WIDGETS,
    ]);
    expect(redditPlugin.defaults.widgets).not.toContain("reddit-posts");
    expect(redditPlugin.docsPath).toBe("reddit");
    expect(redditPlugin.bitsUsed).toEqual(REDDIT_BITS_USED);
    expect(redditPlugin.bitsUsed).toContain("Stat");
    expect(redditPlugin.bitsUsed).toContain("List");
    expect(redditPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        {
          "reddit-karma": ["reddit"],
          "reddit-posts": ["reddit"],
        },
        redditPlugin.widgets,
      ),
    );
    for (const name of redditPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("does not fetch from widget or plugin source", () => {
    const source = sourceOf(PACK_DIR);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("www.reddit.com");
  });

  it("rejects a widget with no integration list", () => {
    expect(() => deriveIntegrationUnion({}, ["reddit-karma"])).toThrow(
      /no integrations list/,
    );
  });
});
