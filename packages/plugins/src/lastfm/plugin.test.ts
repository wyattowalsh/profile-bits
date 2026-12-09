import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  LASTFM_DEFAULT_WIDGET_IDS,
  LASTFM_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/lastfm.ts";
import {
  deriveIntegrationUnion,
  LASTFM_BITS_USED,
  lastfmPlugin,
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

describe("lastfmPlugin pack registry", () => {
  it("registers lastfm-scrobbles and opt-in lastfm-artists", () => {
    expect(lastfmPlugin.id).toBe("lastfm");
    expect(lastfmPlugin.docsPath).toBe("lastfm");
    expect([...lastfmPlugin.defaults.widgets]).toEqual([
      ...LASTFM_DEFAULT_WIDGET_IDS,
    ]);
    expect(lastfmPlugin.defaults.widgets).not.toContain("lastfm-artists");
    expect(lastfmPlugin.integrations).toEqual(["lastfm"]);
    expect(lastfmPlugin.integrations).toEqual(
      deriveIntegrationUnion(LASTFM_WIDGET_INTEGRATIONS, lastfmPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(lastfmPlugin.bitsUsed).toEqual(LASTFM_BITS_USED);
    expect([...lastfmPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/lastfm-scrobbles/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/lastfm-artists/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Sparkline")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(lastfmPlugin.bitsUsed).toContain(name);
    }
    for (const name of lastfmPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("lastfm/payload.ts");
  });
});
