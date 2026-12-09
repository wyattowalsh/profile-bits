import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  MODRINTH_DEFAULT_WIDGET_IDS,
  MODRINTH_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/modrinth.ts";
import {
  deriveIntegrationUnion,
  MODRINTH_BITS_USED,
  modrinthPlugin,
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

describe("modrinthPlugin pack registry", () => {
  it("registers modrinth-project and opt-in modrinth-versions", () => {
    expect(modrinthPlugin.id).toBe("modrinth");
    expect(modrinthPlugin.title).toBe("Modrinth");
    expect(modrinthPlugin.docsPath).toBe("modrinth");
    expect(modrinthPlugin.widgets).toEqual([
      "modrinth-project",
      "modrinth-versions",
    ]);
    expect(modrinthPlugin.defaults.widgets).toEqual(["modrinth-project"]);
    expect([...modrinthPlugin.defaults.widgets]).toEqual([
      ...MODRINTH_DEFAULT_WIDGET_IDS,
    ]);
    expect(modrinthPlugin.defaults.widgets).not.toContain("modrinth-versions");
    expect(modrinthPlugin.integrations).toEqual(["modrinth"]);
    expect(modrinthPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        MODRINTH_WIDGET_INTEGRATIONS,
        modrinthPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(modrinthPlugin.bitsUsed).toEqual(MODRINTH_BITS_USED);
    expect([...modrinthPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/modrinth-project/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/modrinth-versions/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(modrinthPlugin.bitsUsed).toContain(name);
    }
    for (const name of modrinthPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("modrinth/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
