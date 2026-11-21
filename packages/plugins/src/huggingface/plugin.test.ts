import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  HUGGINGFACE_DEFAULT_WIDGET_IDS,
  HUGGINGFACE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/huggingface.ts";
import {
  HUGGINGFACE_BITS_USED,
  huggingfacePlugin,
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

describe("huggingfacePlugin pack registry", () => {
  it("registers hf-models and opt-in hf-likes", () => {
    expect(huggingfacePlugin.id).toBe("huggingface");
    expect(huggingfacePlugin.title).toBe("Hugging Face");
    expect(huggingfacePlugin.docsPath).toBe("huggingface");
    expect([...huggingfacePlugin.widgets]).toEqual([
      "hf-models",
      "hf-likes",
    ]);
    expect([...huggingfacePlugin.defaults.widgets]).toEqual([
      ...HUGGINGFACE_DEFAULT_WIDGET_IDS,
    ]);
    expect(huggingfacePlugin.defaults.widgets).not.toContain("hf-likes");
    expect(huggingfacePlugin.integrations).toEqual(["huggingface"]);
    expect(huggingfacePlugin.integrations).toEqual(
      deriveIntegrationUnion(
        HUGGINGFACE_WIDGET_INTEGRATIONS,
        huggingfacePlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(huggingfacePlugin.bitsUsed).toEqual(HUGGINGFACE_BITS_USED);
    expect([...huggingfacePlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/hf-models/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/hf-likes/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("List")).toBe(true);
    expect(imported.has("Ring")).toBe(true);
    for (const name of imported) {
      expect(huggingfacePlugin.bitsUsed).toContain(name);
    }
    for (const name of huggingfacePlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("huggingface/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
