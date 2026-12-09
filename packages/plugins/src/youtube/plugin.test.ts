import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  YOUTUBE_DEFAULT_WIDGET_IDS,
  YOUTUBE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/youtube.ts";
import {
  deriveIntegrationUnion,
  YOUTUBE_BITS_USED,
  youtubePlugin,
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

describe("youtubePlugin pack registry", () => {
  it("registers youtube-channel and opt-in youtube-uploads", () => {
    expect(youtubePlugin.id).toBe("youtube");
    expect(youtubePlugin.docsPath).toBe("youtube");
    expect([...youtubePlugin.defaults.widgets]).toEqual([
      ...YOUTUBE_DEFAULT_WIDGET_IDS,
    ]);
    expect(youtubePlugin.defaults.widgets).not.toContain("youtube-uploads");
    expect(youtubePlugin.integrations).toEqual(["youtube"]);
    expect(youtubePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        YOUTUBE_WIDGET_INTEGRATIONS,
        youtubePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(youtubePlugin.bitsUsed).toEqual(YOUTUBE_BITS_USED);
    expect([...youtubePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/youtube-channel/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/youtube-uploads/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Image")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(youtubePlugin.bitsUsed).toContain(name);
    }
    for (const name of youtubePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("youtube/payload.ts");
  });
});
