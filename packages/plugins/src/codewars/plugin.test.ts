import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CODEWARS_PACK_DEFAULT_WIDGETS,
  CODEWARS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codewars.ts";
import {
  CODEWARS_BITS_USED,
  codewarsPlugin,
  deriveIntegrationUnion,
} from "./plugin.js";

const PACK_DIR = fileURLToPath(new URL(".", import.meta.url));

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

describe("codewarsPlugin pack registry", () => {
  it("defaults to codewars-honor on the codewars integration", () => {
    expect(codewarsPlugin.id).toBe("codewars");
    expect(codewarsPlugin.widgets).toEqual(["codewars-honor", "codewars-kata"]);
    expect(codewarsPlugin.integrations).toEqual(["codewars"]);
    expect(codewarsPlugin.defaults.widgets).toEqual(["codewars-honor"]);
    expect(codewarsPlugin.defaults.widgets).toEqual([
      ...CODEWARS_PACK_DEFAULT_WIDGETS,
    ]);
    expect(codewarsPlugin.defaults.widgets).not.toContain("codewars-kata");
    expect(codewarsPlugin.docsPath).toBe("codewars");
    expect(codewarsPlugin.bitsUsed).toEqual(CODEWARS_BITS_USED);
    expect(codewarsPlugin.bitsUsed).toContain("Ring");
    expect(codewarsPlugin.bitsUsed).toContain("Stat");
    expect(codewarsPlugin.bitsUsed).toContain("Rating");
    expect(codewarsPlugin.bitsUsed).toContain("List");
    expect(codewarsPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        CODEWARS_WIDGET_INTEGRATIONS,
        codewarsPlugin.widgets,
      ),
    );
    for (const name of codewarsPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("does not fetch from widget or plugin source", () => {
    const source = sourceOf(PACK_DIR);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
  });
});
