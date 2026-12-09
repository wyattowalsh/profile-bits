import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CODEBERG_DEFAULT_WIDGET_IDS,
  CODEBERG_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codeberg.ts";
import {
  CODEBERG_BITS_USED,
  codebergPlugin,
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

describe("codebergPlugin pack registry", () => {
  it("registers codeberg-repos and opt-in codeberg-stars", () => {
    expect(codebergPlugin.id).toBe("codeberg");
    expect(codebergPlugin.title).toBe("Codeberg");
    expect(codebergPlugin.docsPath).toBe("codeberg");
    expect([...codebergPlugin.widgets]).toEqual([
      "codeberg-repos",
      "codeberg-stars",
    ]);
    expect([...codebergPlugin.defaults.widgets]).toEqual([
      ...CODEBERG_DEFAULT_WIDGET_IDS,
    ]);
    expect(codebergPlugin.defaults.widgets).not.toContain("codeberg-stars");
    expect(codebergPlugin.integrations).toEqual(["codeberg"]);
    expect(codebergPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        CODEBERG_WIDGET_INTEGRATIONS,
        codebergPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(codebergPlugin.bitsUsed).toEqual(CODEBERG_BITS_USED);
    expect([...codebergPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/codeberg-repos/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/codeberg-stars/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("List")).toBe(true);
    expect(imported.has("Stat")).toBe(true);
    for (const name of imported) {
      expect(codebergPlugin.bitsUsed).toContain(name);
    }
    for (const name of codebergPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("codeberg/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
