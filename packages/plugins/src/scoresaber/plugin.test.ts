import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { SCORESABER_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/scoresaber.ts";
import {
  deriveIntegrationUnion,
  SCORESABER_BITS_USED,
  scoresaberPlugin,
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

describe("scoresaberPlugin pack registry", () => {
  it("registers scoresaber-player and opt-in scoresaber-scores", () => {
    expect(scoresaberPlugin.id).toBe("scoresaber");
    expect(scoresaberPlugin.title).toBe("ScoreSaber");
    expect(scoresaberPlugin.docsPath).toBe("scoresaber");
    expect(scoresaberPlugin.widgets).toEqual([
      "scoresaber-player",
      "scoresaber-scores",
    ]);
    expect(scoresaberPlugin.widgets).toHaveLength(2);
    expect(scoresaberPlugin.defaults.widgets).toEqual(["scoresaber-player"]);
    expect(scoresaberPlugin.defaults.widgets).not.toContain(
      "scoresaber-scores",
    );
    expect(scoresaberPlugin.integrations).toEqual(["scoresaber"]);
    expect(scoresaberPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        SCORESABER_WIDGET_INTEGRATIONS,
        scoresaberPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(scoresaberPlugin.bitsUsed).toEqual(SCORESABER_BITS_USED);
    expect([...scoresaberPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/scoresaber-player/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/scoresaber-scores/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Rank")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(scoresaberPlugin.bitsUsed).toContain(name);
    }
    for (const name of scoresaberPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("scoresaber/payload.ts");
  });
});
