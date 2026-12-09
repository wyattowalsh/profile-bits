import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  STRAVA_DEFAULT_WIDGET_IDS,
  STRAVA_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/strava.ts";
import {
  deriveIntegrationUnion,
  STRAVA_BITS_USED,
  stravaPlugin,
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

describe("stravaPlugin pack registry", () => {
  it("registers strava-activities and opt-in strava-totals", () => {
    expect(stravaPlugin.id).toBe("strava");
    expect(stravaPlugin.docsPath).toBe("strava");
    expect([...stravaPlugin.defaults.widgets]).toEqual([
      ...STRAVA_DEFAULT_WIDGET_IDS,
    ]);
    expect(stravaPlugin.defaults.widgets).not.toContain("strava-totals");
    expect(stravaPlugin.integrations).toEqual(["strava"]);
    expect(stravaPlugin.integrations).toEqual(
      deriveIntegrationUnion(STRAVA_WIDGET_INTEGRATIONS, stravaPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(stravaPlugin.bitsUsed).toEqual(STRAVA_BITS_USED);
    expect([...stravaPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/strava-activities/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/strava-totals/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Sparkline")).toBe(true);
    expect(imported.has("Stat")).toBe(true);
    for (const name of imported) {
      expect(stravaPlugin.bitsUsed).toContain(name);
    }
    for (const name of stravaPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("strava/payload.ts");
  });
});
