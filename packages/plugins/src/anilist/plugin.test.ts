import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  ANILIST_DEFAULT_WIDGET_IDS,
  ANILIST_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/anilist.ts";
import {
  ANILIST_BITS_USED,
  anilistPlugin,
  deriveIntegrationUnion,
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

describe("anilistPlugin pack registry", () => {
  it("registers anilist-overview and opt-in anilist-activity", () => {
    expect(anilistPlugin.id).toBe("anilist");
    expect(anilistPlugin.title).toBe("AniList");
    expect(anilistPlugin.docsPath).toBe("anilist");
    expect([...anilistPlugin.widgets]).toEqual([
      "anilist-overview",
      "anilist-activity",
    ]);
    expect([...anilistPlugin.defaults.widgets]).toEqual([
      ...ANILIST_DEFAULT_WIDGET_IDS,
    ]);
    expect(anilistPlugin.defaults.widgets).not.toContain("anilist-activity");
    expect(anilistPlugin.integrations).toEqual(["anilist"]);
    expect(anilistPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        ANILIST_WIDGET_INTEGRATIONS,
        anilistPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(anilistPlugin.bitsUsed).toEqual(ANILIST_BITS_USED);
    expect([...anilistPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/anilist-overview/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/anilist-activity/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Pie")).toBe(true);
    expect(imported.has("Calendar")).toBe(true);
    for (const name of imported) {
      expect(anilistPlugin.bitsUsed).toContain(name);
    }
    for (const name of anilistPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("anilist/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
