import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  DBLP_DEFAULT_WIDGET_IDS,
  DBLP_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/dblp.ts";
import {
  DBLP_BITS_USED,
  dblpPlugin,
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

describe("dblpPlugin pack registry", () => {
  it("registers dblp-author and opt-in dblp-pubs", () => {
    expect(dblpPlugin.id).toBe("dblp");
    expect(dblpPlugin.widgets).toEqual(["dblp-author", "dblp-pubs"]);
    expect(dblpPlugin.defaults.widgets).toEqual(["dblp-author"]);
    expect([...dblpPlugin.defaults.widgets]).toEqual([
      ...DBLP_DEFAULT_WIDGET_IDS,
    ]);
    expect(dblpPlugin.defaults.widgets).not.toContain("dblp-pubs");
    expect(dblpPlugin.integrations).toEqual(
      deriveIntegrationUnion(DBLP_WIDGET_INTEGRATIONS, dblpPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(dblpPlugin.bitsUsed).toEqual(DBLP_BITS_USED);
    expect([...dblpPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(STARTER);
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/dblp-author/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/dblp-pubs/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Table")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(dblpPlugin.bitsUsed).toContain(name);
    }
    for (const name of dblpPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("dblp/payload.ts");
  });
});
