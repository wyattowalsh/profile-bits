import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  BITBUCKET_DEFAULT_WIDGET_IDS,
  BITBUCKET_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/bitbucket.ts";
import {
  BITBUCKET_BITS_USED,
  bitbucketPlugin,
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

describe("bitbucketPlugin pack registry", () => {
  it("registers bitbucket-user and opt-in bitbucket-repos", () => {
    expect(bitbucketPlugin.id).toBe("bitbucket");
    expect(bitbucketPlugin.title).toBe("Bitbucket");
    expect(bitbucketPlugin.docsPath).toBe("bitbucket");
    expect(bitbucketPlugin.widgets).toEqual([
      "bitbucket-user",
      "bitbucket-repos",
    ]);
    expect(bitbucketPlugin.defaults.widgets).toEqual(["bitbucket-user"]);
    expect([...bitbucketPlugin.defaults.widgets]).toEqual([
      ...BITBUCKET_DEFAULT_WIDGET_IDS,
    ]);
    expect(bitbucketPlugin.defaults.widgets).not.toContain("bitbucket-repos");
    expect(bitbucketPlugin.integrations).toEqual(["bitbucket"]);
    expect(bitbucketPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        BITBUCKET_WIDGET_INTEGRATIONS,
        bitbucketPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(bitbucketPlugin.bitsUsed).toEqual(BITBUCKET_BITS_USED);
    expect([...bitbucketPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/bitbucket-user/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/bitbucket-repos/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Image")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(bitbucketPlugin.bitsUsed).toContain(name);
    }
    for (const name of bitbucketPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("bitbucket/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
