import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  PYPI_PACK_DEFAULT_WIDGETS,
  PYPI_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/pypi.ts";
import {
  deriveIntegrationUnion,
  PYPI_BITS_USED,
  pypiPlugin,
} from "./plugin.js";

const PACK_DIR = fileURLToPath(new URL(".", import.meta.url));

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

describe("pypiPlugin pack registry", () => {
  it("defaults to pypi-downloads on the pypi integration", () => {
    expect(pypiPlugin.id).toBe("pypi");
    expect(pypiPlugin.widgets).toEqual(["pypi-downloads", "pypi-project"]);
    expect(pypiPlugin.integrations).toEqual(["pypi"]);
    expect(pypiPlugin.defaults.widgets).toEqual(["pypi-downloads"]);
    expect(pypiPlugin.defaults.widgets).toEqual([...PYPI_PACK_DEFAULT_WIDGETS]);
    expect(pypiPlugin.defaults.widgets).not.toContain("pypi-project");
    expect(pypiPlugin.docsPath).toBe("pypi");
    expect(pypiPlugin.bitsUsed).toEqual(PYPI_BITS_USED);
    expect(pypiPlugin.bitsUsed).toContain("Sparkline");
    expect(pypiPlugin.bitsUsed).toContain("Stat");
    expect(pypiPlugin.integrations).toEqual(
      deriveIntegrationUnion(PYPI_WIDGET_INTEGRATIONS, pypiPlugin.widgets),
    );
    for (const name of pypiPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("does not fetch from widget or plugin source", () => {
    const source = sourceOf(PACK_DIR);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
  });
});
