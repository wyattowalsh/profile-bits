import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { SPEEDRUN_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/speedrun.ts";
import {
  deriveIntegrationUnion,
  SPEEDRUN_BITS_USED,
  speedrunPlugin,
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
  const found = source.matchAll(
    /import\s+\{([^}]+)\}\s+from\s+"@profile-bits\/bits"/g,
  );
  const names: string[] = [];
  for (const match of found) {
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

describe("speedrunPlugin pack registry", () => {
  it("registers speedrun-user and opt-in speedrun-pbs", () => {
    expect(speedrunPlugin.id).toBe("speedrun");
    expect(speedrunPlugin.docsPath).toBe("speedrun");
    expect(speedrunPlugin.widgets).toEqual(["speedrun-user", "speedrun-pbs"]);
    expect(speedrunPlugin.widgets).toHaveLength(2);
    expect(speedrunPlugin.defaults.widgets).toEqual(["speedrun-user"]);
    expect(speedrunPlugin.defaults.widgets).not.toContain("speedrun-pbs");
    expect(speedrunPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        SPEEDRUN_WIDGET_INTEGRATIONS,
        speedrunPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(speedrunPlugin.bitsUsed).toEqual(SPEEDRUN_BITS_USED);
    expect([...speedrunPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set(bitImports(source));
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Table")).toBe(true);
    for (const name of imported) {
      expect(speedrunPlugin.bitsUsed).toContain(name);
    }
    for (const name of speedrunPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("speedrun/payload.ts");
  });
});
