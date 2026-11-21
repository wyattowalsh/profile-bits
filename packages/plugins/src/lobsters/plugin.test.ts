import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  LOBSTERS_PACK_DEFAULT_WIDGETS,
  LOBSTERS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/lobsters.ts";
import {
  deriveIntegrationUnion,
  LOBSTERS_BITS_USED,
  lobstersPlugin,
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

describe("lobstersPlugin pack registry", () => {
  it("defaults to lobsters-karma on the lobsters integration", () => {
    expect(lobstersPlugin.id).toBe("lobsters");
    expect(lobstersPlugin.widgets).toEqual([
      "lobsters-karma",
      "lobsters-stories",
    ]);
    expect(lobstersPlugin.integrations).toEqual(["lobsters"]);
    expect(lobstersPlugin.defaults.widgets).toEqual(["lobsters-karma"]);
    expect(lobstersPlugin.defaults.widgets).toEqual([
      ...LOBSTERS_PACK_DEFAULT_WIDGETS,
    ]);
    expect(lobstersPlugin.defaults.widgets).not.toContain("lobsters-stories");
    expect(lobstersPlugin.docsPath).toBe("lobsters");
    expect(lobstersPlugin.bitsUsed).toEqual(LOBSTERS_BITS_USED);
    expect(lobstersPlugin.bitsUsed).toContain("Stat");
    expect(lobstersPlugin.bitsUsed).toContain("Quote");
    expect(lobstersPlugin.bitsUsed).toContain("List");
    expect(lobstersPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        LOBSTERS_WIDGET_INTEGRATIONS,
        lobstersPlugin.widgets,
      ),
    );
    for (const name of lobstersPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("does not fetch from widget or plugin source", () => {
    const source = sourceOf(PACK_DIR);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
  });
});
