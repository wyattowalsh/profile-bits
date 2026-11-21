import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import { MUSICBRAINZ_WIDGET_INTEGRATIONS } from "../../../core/src/catalog/musicbrainz.ts";
import {
  deriveIntegrationUnion,
  MUSICBRAINZ_BITS_USED,
  musicbrainzPlugin,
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
  const names: string[] = [];
  for (const match of source.matchAll(
    /import\s+\{([^}]+)\}\s+from\s+"@profile-bits\/bits"/g,
  )) {
    const body = match[1];
    if (body === undefined) {
      continue;
    }
    for (const part of body.split(",")) {
      const name = part.trim();
      if (name !== "") {
        names.push(name);
      }
    }
  }
  return names;
}

describe("musicbrainzPlugin pack registry", () => {
  it("registers musicbrainz-artist and opt-in musicbrainz-releases", () => {
    expect(musicbrainzPlugin.id).toBe("musicbrainz");
    expect(musicbrainzPlugin.docsPath).toBe("musicbrainz");
    expect(musicbrainzPlugin.widgets).toEqual([
      "musicbrainz-artist",
      "musicbrainz-releases",
    ]);
    expect(musicbrainzPlugin.widgets).toHaveLength(2);
    expect(musicbrainzPlugin.defaults.widgets).toEqual(["musicbrainz-artist"]);
    expect(musicbrainzPlugin.defaults.widgets).not.toContain(
      "musicbrainz-releases",
    );
    expect(musicbrainzPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        MUSICBRAINZ_WIDGET_INTEGRATIONS,
        musicbrainzPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(musicbrainzPlugin.bitsUsed).toEqual(MUSICBRAINZ_BITS_USED);
    expect([...musicbrainzPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set(bitImports(source));
    expect(imported.has("Image")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(musicbrainzPlugin.bitsUsed).toContain(name);
    }
    for (const name of musicbrainzPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("musicbrainz/payload.ts");
  });
});
