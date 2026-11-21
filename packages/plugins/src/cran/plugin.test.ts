import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CRAN_DEFAULT_WIDGET_IDS,
  CRAN_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/cran.ts";
import {
  CRAN_BITS_USED,
  cranPlugin,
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

describe("cranPlugin pack registry", () => {
  it("registers cran-package and opt-in cran-downloads", () => {
    expect(cranPlugin.id).toBe("cran");
    expect(cranPlugin.title).toBe("CRAN");
    expect(cranPlugin.docsPath).toBe("cran");
    expect(cranPlugin.widgets).toEqual([
      "cran-package",
      "cran-downloads",
    ]);
    expect(cranPlugin.defaults.widgets).toEqual(["cran-package"]);
    expect([...cranPlugin.defaults.widgets]).toEqual([
      ...CRAN_DEFAULT_WIDGET_IDS,
    ]);
    expect(cranPlugin.defaults.widgets).not.toContain("cran-downloads");
    expect(cranPlugin.integrations).toEqual(["cran"]);
    expect(cranPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        CRAN_WIDGET_INTEGRATIONS,
        cranPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(cranPlugin.bitsUsed).toEqual(CRAN_BITS_USED);
    expect([...cranPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/cran-package/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/cran-downloads/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(cranPlugin.bitsUsed).toContain(name);
    }
    for (const name of cranPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("cran/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
