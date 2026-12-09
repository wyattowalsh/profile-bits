import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  PACKAGIST_DEFAULT_WIDGET_IDS,
  PACKAGIST_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/packagist.ts";
import {
  deriveIntegrationUnion,
  PACKAGIST_BITS_USED,
  packagistPlugin,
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

describe("packagistPlugin pack registry", () => {
  it("registers packagist-package and opt-in packagist-downloads", () => {
    expect(packagistPlugin.id).toBe("packagist");
    expect(packagistPlugin.title).toBe("Packagist");
    expect(packagistPlugin.docsPath).toBe("packagist");
    expect(packagistPlugin.widgets).toEqual([
      "packagist-package",
      "packagist-downloads",
    ]);
    expect(packagistPlugin.defaults.widgets).toEqual(["packagist-package"]);
    expect([...packagistPlugin.defaults.widgets]).toEqual([
      ...PACKAGIST_DEFAULT_WIDGET_IDS,
    ]);
    expect(packagistPlugin.defaults.widgets).not.toContain(
      "packagist-downloads",
    );
    expect(packagistPlugin.integrations).toEqual(["packagist"]);
    expect(packagistPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        PACKAGIST_WIDGET_INTEGRATIONS,
        packagistPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(packagistPlugin.bitsUsed).toEqual(PACKAGIST_BITS_USED);
    expect([...packagistPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/packagist-package/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/packagist-downloads/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(packagistPlugin.bitsUsed).toContain(name);
    }
    for (const name of packagistPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("packagist/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
