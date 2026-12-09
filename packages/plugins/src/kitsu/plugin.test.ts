import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { KITSU_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/kitsu.ts";
import {
  deriveIntegrationUnion,
  KITSU_BITS_USED,
  kitsuPlugin,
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

describe("kitsuPlugin pack registry", () => {
  it("registers kitsu-user and opt-in kitsu-library", () => {
    expect(kitsuPlugin.id).toBe("kitsu");
    expect(kitsuPlugin.docsPath).toBe("kitsu");
    expect(kitsuPlugin.widgets).toEqual(["kitsu-user", "kitsu-library"]);
    expect(kitsuPlugin.widgets).toHaveLength(2);
    expect(kitsuPlugin.defaults.widgets).toEqual(["kitsu-user"]);
    expect(kitsuPlugin.defaults.widgets).not.toContain("kitsu-library");
    expect(kitsuPlugin.integrations).toEqual(
      deriveIntegrationUnion(KITSU_WIDGET_INTEGRATIONS, kitsuPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(kitsuPlugin.bitsUsed).toEqual(KITSU_BITS_USED);
    expect([...kitsuPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(STARTER);
    const source = sourceOf(PACK_DIR);
    const imported = new Set(bitImports(source));
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Pie")).toBe(true);
    for (const name of imported) {
      expect(kitsuPlugin.bitsUsed).toContain(name);
    }
    for (const name of kitsuPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("kitsu/payload.ts");
  });
});
