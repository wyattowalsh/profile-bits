import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CRATES_PACK_DEFAULT_WIDGETS,
  CRATES_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/crates.ts";
import {
  CRATES_BITS_USED,
  cratesPlugin,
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

describe("cratesPlugin pack registry", () => {
  it("defaults to crates-downloads on the crates integration", () => {
    expect(cratesPlugin.id).toBe("crates");
    expect(cratesPlugin.widgets).toEqual(["crates-downloads", "crates-crate"]);
    expect(cratesPlugin.integrations).toEqual(["crates"]);
    expect(cratesPlugin.defaults.widgets).toEqual(["crates-downloads"]);
    expect(cratesPlugin.defaults.widgets).toEqual([
      ...CRATES_PACK_DEFAULT_WIDGETS,
    ]);
    expect(cratesPlugin.defaults.widgets).not.toContain("crates-crate");
    expect(cratesPlugin.docsPath).toBe("crates");
    expect(cratesPlugin.bitsUsed).toEqual(CRATES_BITS_USED);
    expect(cratesPlugin.bitsUsed).toContain("Sparkline");
    expect(cratesPlugin.bitsUsed).toContain("Stat");
    expect(cratesPlugin.integrations).toEqual(
      deriveIntegrationUnion(CRATES_WIDGET_INTEGRATIONS, cratesPlugin.widgets),
    );
    for (const name of cratesPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("does not fetch from widget or plugin source", () => {
    const source = sourceOf(PACK_DIR);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
  });
});
