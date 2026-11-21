import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CODEFORCES_DEFAULT_WIDGET_IDS,
  CODEFORCES_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codeforces.ts";
import {
  CODEFORCES_BITS_USED,
  codeforcesPlugin,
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

describe("codeforcesPlugin pack registry", () => {
  it("registers codeforces-rating and opt-in codeforces-contests", () => {
    expect(codeforcesPlugin.id).toBe("codeforces");
    expect(codeforcesPlugin.title).toBe("Codeforces");
    expect(codeforcesPlugin.docsPath).toBe("codeforces");
    expect(codeforcesPlugin.widgets).toEqual([
      "codeforces-rating",
      "codeforces-contests",
    ]);
    expect(codeforcesPlugin.defaults.widgets).toEqual(["codeforces-rating"]);
    expect([...codeforcesPlugin.defaults.widgets]).toEqual([
      ...CODEFORCES_DEFAULT_WIDGET_IDS,
    ]);
    expect(codeforcesPlugin.defaults.widgets).not.toContain(
      "codeforces-contests",
    );
    expect(codeforcesPlugin.integrations).toEqual(["codeforces"]);
    expect(codeforcesPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        CODEFORCES_WIDGET_INTEGRATIONS,
        codeforcesPlugin.widgets,
      ),
    );
    expect(CODEFORCES_WIDGET_INTEGRATIONS["codeforces-rating"]).toEqual([
      "codeforces",
    ]);
    expect(CODEFORCES_WIDGET_INTEGRATIONS["codeforces-contests"]).toEqual([
      "codeforces",
    ]);
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(codeforcesPlugin.bitsUsed).toEqual(CODEFORCES_BITS_USED);
    expect([...codeforcesPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/codeforces-rating/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/codeforces-contests/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Rank")).toBe(true);
    expect(imported.has("Calendar")).toBe(true);
    for (const name of imported) {
      expect(codeforcesPlugin.bitsUsed).toContain(name);
    }
    for (const name of codeforcesPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("codeforces/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
