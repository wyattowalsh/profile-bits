import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  NUGET_DEFAULT_WIDGET_IDS,
  NUGET_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/nuget.ts";
import {
  deriveIntegrationUnion,
  NUGET_BITS_USED,
  nugetPlugin,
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

describe("nugetPlugin pack registry", () => {
  it("registers nuget-package and opt-in nuget-downloads", () => {
    expect(nugetPlugin.id).toBe("nuget");
    expect(nugetPlugin.title).toBe("NuGet");
    expect(nugetPlugin.docsPath).toBe("nuget");
    expect(nugetPlugin.widgets).toEqual(["nuget-package", "nuget-downloads"]);
    expect(nugetPlugin.defaults.widgets).toEqual(["nuget-package"]);
    expect([...nugetPlugin.defaults.widgets]).toEqual([
      ...NUGET_DEFAULT_WIDGET_IDS,
    ]);
    expect(nugetPlugin.defaults.widgets).not.toContain("nuget-downloads");
    expect(nugetPlugin.integrations).toEqual(["nuget"]);
    expect(nugetPlugin.integrations).toEqual(
      deriveIntegrationUnion(NUGET_WIDGET_INTEGRATIONS, nugetPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(nugetPlugin.bitsUsed).toEqual(NUGET_BITS_USED);
    expect([...nugetPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(STARTER);
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/nuget-package/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/nuget-downloads/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("Sparkline")).toBe(true);
    for (const name of imported) {
      expect(nugetPlugin.bitsUsed).toContain(name);
    }
    for (const name of nugetPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("nuget/payload.ts");
    expect(source).not.toMatch(/fixtures\/.*\.json/);
  });
});
