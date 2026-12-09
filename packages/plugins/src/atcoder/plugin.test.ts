import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  ATCODER_DEFAULT_WIDGET_IDS,
  ATCODER_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/atcoder.ts";
import {
  ATCODER_BITS_USED,
  atcoderPlugin,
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

describe("atcoderPlugin pack registry", () => {
  it("registers atcoder-rating and opt-in atcoder-history", () => {
    expect(atcoderPlugin.id).toBe("atcoder");
    expect(atcoderPlugin.docsPath).toBe("atcoder");
    expect([...atcoderPlugin.defaults.widgets]).toEqual([
      ...ATCODER_DEFAULT_WIDGET_IDS,
    ]);
    expect(atcoderPlugin.defaults.widgets).not.toContain("atcoder-history");
    expect(atcoderPlugin.integrations).toEqual(["atcoder"]);
    expect(atcoderPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        ATCODER_WIDGET_INTEGRATIONS,
        atcoderPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(atcoderPlugin.bitsUsed).toEqual(ATCODER_BITS_USED);
    expect([...atcoderPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/atcoder-rating/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/atcoder-history/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Rank")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(atcoderPlugin.bitsUsed).toContain(name);
    }
    for (const name of atcoderPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("atcoder/payload.ts");
  });
});
