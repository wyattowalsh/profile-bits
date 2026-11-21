import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  SOURCEHUT_DEFAULT_WIDGET_IDS,
  SOURCEHUT_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/sourcehut.ts";
import {
  deriveIntegrationUnion,
  SOURCEHUT_BITS_USED,
  sourcehutPlugin,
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

describe("sourcehutPlugin pack registry", () => {
  it("registers sourcehut-user and opt-in sourcehut-repos", () => {
    expect(sourcehutPlugin.id).toBe("sourcehut");
    expect(sourcehutPlugin.widgets).toEqual([
      "sourcehut-user",
      "sourcehut-repos",
    ]);
    expect(sourcehutPlugin.defaults.widgets).toEqual(["sourcehut-user"]);
    expect([...sourcehutPlugin.defaults.widgets]).toEqual([
      ...SOURCEHUT_DEFAULT_WIDGET_IDS,
    ]);
    expect(sourcehutPlugin.defaults.widgets).not.toContain("sourcehut-repos");
    expect(sourcehutPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        SOURCEHUT_WIDGET_INTEGRATIONS,
        sourcehutPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(sourcehutPlugin.bitsUsed).toEqual(SOURCEHUT_BITS_USED);
    expect([...sourcehutPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/sourcehut-user/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/sourcehut-repos/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(sourcehutPlugin.bitsUsed).toContain(name);
    }
    for (const name of sourcehutPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("sourcehut/payload.ts");
  });
});
