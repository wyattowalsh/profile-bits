import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  CTFTIME_DEFAULT_WIDGET_IDS,
  CTFTIME_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/ctftime.ts";
import {
  CTFTIME_BITS_USED,
  ctftimePlugin,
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

describe("ctftimePlugin pack registry", () => {
  it("registers ctftime-user and opt-in ctftime-events", () => {
    expect(ctftimePlugin.id).toBe("ctftime");
    expect(ctftimePlugin.docsPath).toBe("ctftime");
    expect([...ctftimePlugin.defaults.widgets]).toEqual([
      ...CTFTIME_DEFAULT_WIDGET_IDS,
    ]);
    expect(ctftimePlugin.defaults.widgets).not.toContain("ctftime-events");
    expect(ctftimePlugin.integrations).toEqual(["ctftime"]);
    expect(ctftimePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        CTFTIME_WIDGET_INTEGRATIONS,
        ctftimePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(ctftimePlugin.bitsUsed).toEqual(CTFTIME_BITS_USED);
    expect([...ctftimePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/ctftime-user/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/ctftime-events/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Timeline")).toBe(true);
    for (const name of imported) {
      expect(ctftimePlugin.bitsUsed).toContain(name);
    }
    for (const name of ctftimePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("ctftime/payload.ts");
  });
});
