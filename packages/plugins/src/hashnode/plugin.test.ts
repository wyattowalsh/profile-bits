import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  HASHNODE_DEFAULT_WIDGET_IDS,
  HASHNODE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/hashnode.ts";
import {
  deriveIntegrationUnion,
  HASHNODE_BITS_USED,
  hashnodePlugin,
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

describe("hashnodePlugin pack registry", () => {
  it("registers hashnode-posts and opt-in hashnode-followers", () => {
    expect(hashnodePlugin.id).toBe("hashnode");
    expect(hashnodePlugin.title).toBe("Hashnode");
    expect(hashnodePlugin.docsPath).toBe("hashnode");
    expect([...hashnodePlugin.widgets]).toEqual([
      "hashnode-posts",
      "hashnode-followers",
    ]);
    expect([...hashnodePlugin.defaults.widgets]).toEqual([
      ...HASHNODE_DEFAULT_WIDGET_IDS,
    ]);
    expect(hashnodePlugin.defaults.widgets).not.toContain("hashnode-followers");
    expect(hashnodePlugin.integrations).toEqual(["hashnode"]);
    expect(hashnodePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        HASHNODE_WIDGET_INTEGRATIONS,
        hashnodePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(hashnodePlugin.bitsUsed).toEqual(HASHNODE_BITS_USED);
    expect([...hashnodePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/hashnode-posts/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/hashnode-followers/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("List")).toBe(true);
    expect(imported.has("Stat")).toBe(true);
    for (const name of imported) {
      expect(hashnodePlugin.bitsUsed).toContain(name);
    }
    for (const name of hashnodePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("hashnode/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
