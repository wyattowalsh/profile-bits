import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  ORCID_DEFAULT_WIDGET_IDS,
  ORCID_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/orcid.ts";
import {
  deriveIntegrationUnion,
  ORCID_BITS_USED,
  orcidPlugin,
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

describe("orcidPlugin pack registry", () => {
  it("registers orcid-person and opt-in orcid-works", () => {
    expect(orcidPlugin.id).toBe("orcid");
    expect(orcidPlugin.widgets).toEqual(["orcid-person", "orcid-works"]);
    expect(orcidPlugin.defaults.widgets).toEqual(["orcid-person"]);
    expect([...orcidPlugin.defaults.widgets]).toEqual([
      ...ORCID_DEFAULT_WIDGET_IDS,
    ]);
    expect(orcidPlugin.defaults.widgets).not.toContain("orcid-works");
    expect(orcidPlugin.integrations).toEqual(
      deriveIntegrationUnion(ORCID_WIDGET_INTEGRATIONS, orcidPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(orcidPlugin.bitsUsed).toEqual(ORCID_BITS_USED);
    expect([...orcidPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(STARTER);
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/orcid-person/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/orcid-works/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Table")).toBe(true);
    for (const name of imported) {
      expect(orcidPlugin.bitsUsed).toContain(name);
    }
    for (const name of orcidPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("orcid/payload.ts");
  });
});
