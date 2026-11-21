import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { CARD_HEIGHT, CARD_WIDTH } from "@profile-bits/core";
import { describe, expect, it } from "vitest";
import {
  NPM_PACK_DEFAULT_WIDGETS,
  NPM_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/npm.js";
import { deriveIntegrationUnion, NPM_BITS_USED, npmPlugin } from "./plugin.js";

const ROOT = dirname(fileURLToPath(import.meta.url));

describe("npmPlugin pack registry", () => {
  it("registers npm-downloads as the default and npm-package as opt-in", () => {
    expect(npmPlugin.id).toBe("npm");
    expect(npmPlugin.widgets).toEqual(["npm-downloads", "npm-package"]);
    expect(npmPlugin.integrations).toEqual(["npm"]);
    expect(npmPlugin.defaults.widgets).toEqual(["npm-downloads"]);
    expect(npmPlugin.defaults.widgets).toEqual([...NPM_PACK_DEFAULT_WIDGETS]);
    expect(npmPlugin.defaults.widgets).not.toContain("npm-package");
    expect(npmPlugin.docsPath).toBe("npm");
    expect(npmPlugin.bitsUsed).toEqual(NPM_BITS_USED);
    expect(npmPlugin.bitsUsed).toContain("Sparkline");
    expect(npmPlugin.bitsUsed).toContain("Stat");
    expect(npmPlugin.size).toEqual({ width: CARD_WIDTH, height: CARD_HEIGHT });
    expect(npmPlugin.size).toEqual({ width: 480, height: 160 });
    expect(npmPlugin.integrations).toEqual(
      deriveIntegrationUnion(NPM_WIDGET_INTEGRATIONS, npmPlugin.widgets),
    );
    for (const name of npmPlugin.bitsUsed) {
      expect(BIT_EXPORTS).toContain(name);
    }
  });

  it("widget sources render from bits and do not fetch", () => {
    const downloads = readFileSync(
      join(ROOT, "widgets/npm-downloads/widget.tsx"),
      "utf8",
    );
    const packageWidget = readFileSync(
      join(ROOT, "widgets/npm-package/widget.tsx"),
      "utf8",
    );
    const downloadsRender = readFileSync(
      join(ROOT, "widgets/npm-downloads/render.ts"),
      "utf8",
    );
    const packageRender = readFileSync(
      join(ROOT, "widgets/npm-package/render.ts"),
      "utf8",
    );
    expect(downloads).toContain("Sparkline");
    expect(downloads).toContain("Stat");
    expect(packageWidget).toContain("Stat");
    expect(downloadsRender).toContain("renderSvg");
    expect(packageRender).toContain("renderSvg");
    for (const source of [
      downloads,
      packageWidget,
      downloadsRender,
      packageRender,
    ]) {
      expect(source).not.toContain("fetch(");
      expect(source).not.toContain("@profile-bits/integrations");
      expect(source).not.toContain("@takumi-rs");
      expect(source).not.toContain("takumi-js");
    }
  });
});
