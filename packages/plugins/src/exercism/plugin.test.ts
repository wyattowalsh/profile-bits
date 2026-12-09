import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { EXERCISM_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/exercism.ts";
import {
  deriveIntegrationUnion,
  EXERCISM_BITS_USED,
  exercismPlugin,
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
  const names: string[] = [];
  for (const match of source.matchAll(
    /import\s+\{([^}]+)\}\s+from\s+"@profile-bits\/bits"/g,
  )) {
    const body = match[1];
    if (body === undefined) {
      continue;
    }
    for (const part of body.split(",")) {
      const name = part.trim();
      if (name !== "") {
        names.push(name);
      }
    }
  }
  return names;
}

describe("exercismPlugin pack registry", () => {
  it("registers exercism-profile and opt-in exercism-tracks", () => {
    expect(exercismPlugin.id).toBe("exercism");
    expect(exercismPlugin.docsPath).toBe("exercism");
    expect(exercismPlugin.widgets).toEqual([
      "exercism-profile",
      "exercism-tracks",
    ]);
    expect(exercismPlugin.widgets).toHaveLength(2);
    expect(exercismPlugin.defaults.widgets).toEqual(["exercism-profile"]);
    expect(exercismPlugin.defaults.widgets).not.toContain("exercism-tracks");
    expect(exercismPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        EXERCISM_WIDGET_INTEGRATIONS,
        exercismPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(exercismPlugin.bitsUsed).toEqual(EXERCISM_BITS_USED);
    expect([...exercismPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set(bitImports(source));
    expect(imported.has("Ring")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(exercismPlugin.bitsUsed).toContain(name);
    }
    for (const name of exercismPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("exercism/payload.ts");
  });
});
