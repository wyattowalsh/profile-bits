import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  DOCKERHUB_DEFAULT_WIDGET_IDS,
  DOCKERHUB_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/dockerhub.ts";
import {
  DOCKERHUB_BITS_USED,
  deriveIntegrationUnion,
  dockerhubPlugin,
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

describe("dockerhubPlugin pack registry", () => {
  it("registers docker-pulls and opt-in docker-repo", () => {
    expect(dockerhubPlugin.id).toBe("dockerhub");
    expect(dockerhubPlugin.title).toBe("Docker Hub");
    expect(dockerhubPlugin.docsPath).toBe("dockerhub");
    expect([...dockerhubPlugin.widgets]).toEqual([
      "docker-pulls",
      "docker-repo",
    ]);
    expect([...dockerhubPlugin.defaults.widgets]).toEqual([
      ...DOCKERHUB_DEFAULT_WIDGET_IDS,
    ]);
    expect(dockerhubPlugin.defaults.widgets).not.toContain("docker-repo");
    expect(dockerhubPlugin.integrations).toEqual(["dockerhub"]);
    expect(dockerhubPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        DOCKERHUB_WIDGET_INTEGRATIONS,
        dockerhubPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(dockerhubPlugin.bitsUsed).toEqual(DOCKERHUB_BITS_USED);
    expect([...dockerhubPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/docker-pulls/widget.tsx"), "utf8"),
      ),
      ...bitImports(
        readFileSync(join(PACK_DIR, "widgets/docker-repo/widget.tsx"), "utf8"),
      ),
    ]);
    expect(imported.has("Sparkline")).toBe(true);
    expect(imported.has("Stat")).toBe(true);
    for (const name of imported) {
      expect(dockerhubPlugin.bitsUsed).toContain(name);
    }
    for (const name of dockerhubPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("dockerhub/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
