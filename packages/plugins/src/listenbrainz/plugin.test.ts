import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  LISTENBRAINZ_DEFAULT_WIDGET_IDS,
  LISTENBRAINZ_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/listenbrainz.ts";
import {
  LISTENBRAINZ_BITS_USED,
  listenbrainzPlugin,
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

describe("listenbrainzPlugin pack registry", () => {
  it("registers lb-listens and opt-in lb-tracks", () => {
    expect(listenbrainzPlugin.id).toBe("listenbrainz");
    expect(listenbrainzPlugin.title).toBe("ListenBrainz");
    expect(listenbrainzPlugin.docsPath).toBe("listenbrainz");
    expect([...listenbrainzPlugin.widgets]).toEqual([
      "lb-listens",
      "lb-tracks",
    ]);
    expect([...listenbrainzPlugin.defaults.widgets]).toEqual([
      ...LISTENBRAINZ_DEFAULT_WIDGET_IDS,
    ]);
    expect(listenbrainzPlugin.defaults.widgets).not.toContain("lb-tracks");
    expect(listenbrainzPlugin.integrations).toEqual(["listenbrainz"]);
    expect(listenbrainzPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        LISTENBRAINZ_WIDGET_INTEGRATIONS,
        listenbrainzPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(listenbrainzPlugin.bitsUsed).toEqual(LISTENBRAINZ_BITS_USED);
    expect([...listenbrainzPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/lb-listens/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/lb-tracks/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Sparkline")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(listenbrainzPlugin.bitsUsed).toContain(name);
    }
    for (const name of listenbrainzPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("listenbrainz/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
