import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  HEXPM_DEFAULT_WIDGET_IDS,
  HEXPM_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/hexpm.ts";
import {
  HEXPM_BITS_USED,
  hexpmPlugin,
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

describe("hexpmPlugin pack registry", () => {
  it("registers hex-package and opt-in hex-downloads", () => {
    expect(hexpmPlugin.id).toBe("hexpm");
    expect(hexpmPlugin.title).toBe("Hex");
    expect(hexpmPlugin.docsPath).toBe("hexpm");
    expect(hexpmPlugin.widgets).toEqual([
      "hex-package",
      "hex-downloads",
    ]);
    expect(hexpmPlugin.defaults.widgets).toEqual(["hex-package"]);
    expect([...hexpmPlugin.defaults.widgets]).toEqual([
      ...HEXPM_DEFAULT_WIDGET_IDS,
    ]);
    expect(hexpmPlugin.defaults.widgets).not.toContain("hex-downloads");
    expect(hexpmPlugin.integrations).toEqual(["hexpm"]);
    expect(hexpmPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        HEXPM_WIDGET_INTEGRATIONS,
        hexpmPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(hexpmPlugin.bitsUsed).toEqual(HEXPM_BITS_USED);
    expect([...hexpmPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/hex-package/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/hex-downloads/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(hexpmPlugin.bitsUsed).toContain(name);
    }
    for (const name of hexpmPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("hexpm/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
