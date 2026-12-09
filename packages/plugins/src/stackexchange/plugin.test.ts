import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  STACKEXCHANGE_DEFAULT_WIDGET_IDS,
  STACKEXCHANGE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/stackexchange.ts";
import {
  deriveIntegrationUnion,
  STACKEXCHANGE_BITS_USED,
  stackexchangePlugin,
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

describe("stackexchangePlugin pack registry", () => {
  it("registers stack-reputation and opt-in stack-answers", () => {
    expect(stackexchangePlugin.id).toBe("stackexchange");
    expect(stackexchangePlugin.docsPath).toBe("stackexchange");
    expect([...stackexchangePlugin.defaults.widgets]).toEqual([
      ...STACKEXCHANGE_DEFAULT_WIDGET_IDS,
    ]);
    expect(stackexchangePlugin.defaults.widgets).not.toContain("stack-answers");
    expect(stackexchangePlugin.integrations).toEqual(["stackexchange"]);
    expect(stackexchangePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        STACKEXCHANGE_WIDGET_INTEGRATIONS,
        stackexchangePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(stackexchangePlugin.bitsUsed).toEqual(STACKEXCHANGE_BITS_USED);
    expect([...stackexchangePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/stack-reputation/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/stack-answers/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Table")).toBe(true);
    for (const name of imported) {
      expect(stackexchangePlugin.bitsUsed).toContain(name);
    }
    for (const name of stackexchangePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("stackexchange/payload.ts");
  });
});
