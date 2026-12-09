import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  RUBYGEMS_DEFAULT_WIDGET_IDS,
  RUBYGEMS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/rubygems.ts";
import {
  deriveIntegrationUnion,
  RUBYGEMS_BITS_USED,
  rubygemsPlugin,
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

describe("rubygemsPlugin pack registry", () => {
  it("registers rubygems-gem and opt-in rubygems-downloads", () => {
    expect(rubygemsPlugin.id).toBe("rubygems");
    expect(rubygemsPlugin.title).toBe("RubyGems");
    expect(rubygemsPlugin.docsPath).toBe("rubygems");
    expect(rubygemsPlugin.widgets).toEqual([
      "rubygems-gem",
      "rubygems-downloads",
    ]);
    expect(rubygemsPlugin.defaults.widgets).toEqual(["rubygems-gem"]);
    expect([...rubygemsPlugin.defaults.widgets]).toEqual([
      ...RUBYGEMS_DEFAULT_WIDGET_IDS,
    ]);
    expect(rubygemsPlugin.defaults.widgets).not.toContain("rubygems-downloads");
    expect(rubygemsPlugin.integrations).toEqual(["rubygems"]);
    expect(rubygemsPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        RUBYGEMS_WIDGET_INTEGRATIONS,
        rubygemsPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(rubygemsPlugin.bitsUsed).toEqual(RUBYGEMS_BITS_USED);
    expect([...rubygemsPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/rubygems-gem/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/rubygems-downloads/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(rubygemsPlugin.bitsUsed).toContain(name);
    }
    for (const name of rubygemsPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("rubygems/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
