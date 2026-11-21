import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  LAUNCHPAD_DEFAULT_WIDGET_IDS,
  LAUNCHPAD_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/launchpad.ts";
import {
  deriveIntegrationUnion,
  LAUNCHPAD_BITS_USED,
  launchpadPlugin,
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

describe("launchpadPlugin pack registry", () => {
  it("registers launchpad-user and opt-in launchpad-ppas", () => {
    expect(launchpadPlugin.id).toBe("launchpad");
    expect(launchpadPlugin.widgets).toEqual([
      "launchpad-user",
      "launchpad-ppas",
    ]);
    expect(launchpadPlugin.defaults.widgets).toEqual(["launchpad-user"]);
    expect([...launchpadPlugin.defaults.widgets]).toEqual([
      ...LAUNCHPAD_DEFAULT_WIDGET_IDS,
    ]);
    expect(launchpadPlugin.defaults.widgets).not.toContain("launchpad-ppas");
    expect(launchpadPlugin.integrations).toEqual(
      deriveIntegrationUnion(
        LAUNCHPAD_WIDGET_INTEGRATIONS,
        launchpadPlugin.widgets,
      ),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(launchpadPlugin.bitsUsed).toEqual(LAUNCHPAD_BITS_USED);
    expect([...launchpadPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/launchpad-user/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/launchpad-ppas/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("Stat")).toBe(true);
    expect(imported.has("List")).toBe(true);
    for (const name of imported) {
      expect(launchpadPlugin.bitsUsed).toContain(name);
    }
    for (const name of launchpadPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("launchpad/payload.ts");
  });
});
