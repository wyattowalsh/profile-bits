import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  PUBDEV_DEFAULT_WIDGET_IDS,
  PUBDEV_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/pubdev.ts";
import {
  PUBDEV_BITS_USED,
  pubdevPlugin,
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

describe("pubdevPlugin pack registry", () => {
  it("registers pub-package and opt-in pub-score", () => {
    expect(pubdevPlugin.id).toBe("pubdev");
    expect(pubdevPlugin.title).toBe("pub.dev");
    expect(pubdevPlugin.docsPath).toBe("pubdev");
    expect(pubdevPlugin.widgets).toEqual([
      "pub-package",
      "pub-score",
    ]);
    expect(pubdevPlugin.defaults.widgets).toEqual(["pub-package"]);
    expect([...pubdevPlugin.defaults.widgets]).toEqual([
      ...PUBDEV_DEFAULT_WIDGET_IDS,
    ]);
    expect(pubdevPlugin.defaults.widgets).not.toContain("pub-score");
    expect(pubdevPlugin.integrations).toEqual(["pubdev"]);
    expect(pubdevPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        PUBDEV_WIDGET_INTEGRATIONS,
        pubdevPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(pubdevPlugin.bitsUsed).toEqual(PUBDEV_BITS_USED);
    expect([...pubdevPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/pub-package/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/pub-score/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Ring")).toBe(true);
    for (const name of imported) {
      expect(pubdevPlugin.bitsUsed).toContain(name);
    }
    for (const name of pubdevPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("pubdev/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
