import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS,
  SEMANTICSCHOLAR_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/semanticscholar.ts";
import {
  deriveIntegrationUnion,
  SEMANTICSCHOLAR_BITS_USED,
  semanticscholarPlugin,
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

describe("semanticscholarPlugin pack registry", () => {
  it("registers s2-author and opt-in s2-papers", () => {
    expect(semanticscholarPlugin.id).toBe("semanticscholar");
    expect(semanticscholarPlugin.widgets).toEqual(["s2-author", "s2-papers"]);
    expect(semanticscholarPlugin.defaults.widgets).toEqual(["s2-author"]);
    expect([...semanticscholarPlugin.defaults.widgets]).toEqual([
      ...SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS,
    ]);
    expect(semanticscholarPlugin.defaults.widgets).not.toContain("s2-papers");
    expect(semanticscholarPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        SEMANTICSCHOLAR_WIDGET_INTEGRATIONS,
        semanticscholarPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(semanticscholarPlugin.bitsUsed).toEqual(SEMANTICSCHOLAR_BITS_USED);
    expect(
      [...semanticscholarPlugin.bitsUsed].slice(0, STARTER.length),
    ).toEqual(STARTER);
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/s2-author/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/s2-papers/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Table")).toBe(true);
    expect(imported.has("Delta")).toBe(true);
    for (const name of imported) {
      expect(semanticscholarPlugin.bitsUsed).toContain(name);
    }
    for (const name of semanticscholarPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("semanticscholar/payload.ts");
  });
});
