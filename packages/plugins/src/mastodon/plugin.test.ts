import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  MASTODON_DEFAULT_WIDGET_IDS,
  MASTODON_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/mastodon.ts";
import {
  deriveIntegrationUnion,
  MASTODON_BITS_USED,
  mastodonPlugin,
} from "./plugin.js";

const PACK_DIR = fileURLToPath(new URL(".", import.meta.url));
const STARTER = ["Theme", "Frame", "Stack", "Row", "Text", "Muted"];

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

function bitImports(source: string): string[] {
  const match = source.match(
    /import\s+\{([^}]+)\}\s+from\s+"@profile-bits\/bits"/,
  );
  const body = match?.[1];
  if (body === undefined) {
    return [];
  }
  return body
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

describe("mastodonPlugin pack registry", () => {
  it("registers mastodon-profile and opt-in mastodon-posts", () => {
    expect(mastodonPlugin.id).toBe("mastodon");
    expect(mastodonPlugin.title).toBe("Mastodon");
    expect(mastodonPlugin.docsPath).toBe("mastodon");
    expect([...mastodonPlugin.widgets]).toEqual([
      "mastodon-profile",
      "mastodon-posts",
    ]);
    expect([...mastodonPlugin.defaults.widgets]).toEqual([
      ...MASTODON_DEFAULT_WIDGET_IDS,
    ]);
    expect(mastodonPlugin.defaults.widgets).not.toContain("mastodon-posts");
    expect(mastodonPlugin.integrations).toEqual(["mastodon"]);
    expect(mastodonPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        MASTODON_WIDGET_INTEGRATIONS,
        mastodonPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(mastodonPlugin.bitsUsed).toEqual(MASTODON_BITS_USED);
    expect([...mastodonPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/mastodon-profile/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/mastodon-posts/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Image")).toBe(true);
    expect(imported.has("Timeline")).toBe(true);
    for (const name of imported) {
      expect(mastodonPlugin.bitsUsed).toContain(name);
    }
    for (const name of mastodonPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("mastodon/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
