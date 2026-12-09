import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  OPENDOTA_DEFAULT_WIDGET_IDS,
  OPENDOTA_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/opendota.ts";
import {
  deriveIntegrationUnion,
  OPENDOTA_BITS_USED,
  opendotaPlugin,
  renderOpendotaHeroesSvg,
  renderOpendotaPlayerSvg,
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

describe("opendotaPlugin pack registry", () => {
  it("registers opendota-player and opt-in opendota-heroes", () => {
    expect(opendotaPlugin.id).toBe("opendota");
    expect(opendotaPlugin.title).toBe("OpenDota");
    expect(opendotaPlugin.docsPath).toBe("opendota");
    expect(opendotaPlugin.widgets).toEqual([
      "opendota-player",
      "opendota-heroes",
    ]);
    expect(opendotaPlugin.widgets).toHaveLength(2);
    expect(opendotaPlugin.defaults.widgets).toEqual(["opendota-player"]);
    expect([...opendotaPlugin.defaults.widgets]).toEqual([
      ...OPENDOTA_DEFAULT_WIDGET_IDS,
    ]);
    expect(opendotaPlugin.defaults.widgets).not.toContain("opendota-heroes");
    expect(opendotaPlugin.integrations).toEqual(["opendota"]);
    expect(opendotaPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        OPENDOTA_WIDGET_INTEGRATIONS,
        opendotaPlugin.widgets,
      ),
    );
  });

  it("re-exports both render functions", () => {
    expect(typeof renderOpendotaPlayerSvg).toBe("function");
    expect(typeof renderOpendotaHeroesSvg).toBe("function");
    const pluginSource = readFileSync(join(PACK_DIR, "plugin.ts"), "utf8");
    expect(pluginSource).toContain(
      'from "./widgets/opendota-player/render.js"',
    );
    expect(pluginSource).toContain(
      'from "./widgets/opendota-heroes/render.js"',
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(opendotaPlugin.bitsUsed).toEqual(OPENDOTA_BITS_USED);
    expect([...opendotaPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/opendota-player/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/opendota-heroes/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Table")).toBe(true);
    for (const name of imported) {
      expect(opendotaPlugin.bitsUsed).toContain(name);
    }
    for (const name of opendotaPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("opendota/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
