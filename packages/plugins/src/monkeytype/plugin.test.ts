import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { MONKEYTYPE_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/monkeytype.ts";
import {
  deriveIntegrationUnion,
  MONKEYTYPE_BITS_USED,
  monkeytypePlugin,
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

describe("monkeytypePlugin pack registry", () => {
  it("registers monkeytype-profile and opt-in monkeytype-pbs", () => {
    expect(monkeytypePlugin.id).toBe("monkeytype");
    expect(monkeytypePlugin.docsPath).toBe("monkeytype");
    expect(monkeytypePlugin.widgets).toEqual([
      "monkeytype-profile",
      "monkeytype-pbs",
    ]);
    expect(monkeytypePlugin.widgets).toHaveLength(2);
    expect(monkeytypePlugin.defaults.widgets).toEqual(["monkeytype-profile"]);
    expect(monkeytypePlugin.defaults.widgets).not.toContain("monkeytype-pbs");
    expect(monkeytypePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        MONKEYTYPE_WIDGET_INTEGRATIONS,
        monkeytypePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(monkeytypePlugin.bitsUsed).toEqual(MONKEYTYPE_BITS_USED);
    expect([...monkeytypePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set(bitImports(source));
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(monkeytypePlugin.bitsUsed).toContain(name);
    }
    for (const name of monkeytypePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("monkeytype/payload.ts");
  });
});
