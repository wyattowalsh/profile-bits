import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BIT_EXPORTS } from "@profile-bits/bits";
import { describe, expect, it } from "vitest";
import {
  GITLAB_DEFAULT_WIDGET_IDS,
  GITLAB_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/gitlab.ts";
import {
  deriveIntegrationUnion,
  GITLAB_BITS_USED,
  gitlabPlugin,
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

describe("gitlabPlugin pack registry", () => {
  it("registers gitlab-projects and opt-in gitlab-activity", () => {
    expect(gitlabPlugin.id).toBe("gitlab");
    expect(gitlabPlugin.title).toBe("GitLab");
    expect(gitlabPlugin.docsPath).toBe("gitlab");
    expect(gitlabPlugin.widgets).toEqual([
      "gitlab-projects",
      "gitlab-activity",
    ]);
    expect([...gitlabPlugin.defaults.widgets]).toEqual([
      ...GITLAB_DEFAULT_WIDGET_IDS,
    ]);
    expect(gitlabPlugin.defaults.widgets).not.toContain("gitlab-activity");
    expect(gitlabPlugin.integrations).toEqual(["gitlab"]);
    expect(gitlabPlugin.integrations).toEqual(
      deriveIntegrationUnion(GITLAB_WIDGET_INTEGRATIONS, gitlabPlugin.widgets),
    );
  });

  it("starts bitsUsed with the layout bits and unions imported bits", () => {
    expect(gitlabPlugin.bitsUsed).toEqual(GITLAB_BITS_USED);
    expect([...gitlabPlugin.bitsUsed].slice(0, STARTER.length)).toEqual(
      STARTER,
    );
    const source = sourceOf(PACK_DIR);
    const imported = new Set([
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/gitlab-projects/widget.tsx"),
          "utf8",
        ),
      ),
      ...bitImports(
        readFileSync(
          join(PACK_DIR, "widgets/gitlab-activity/widget.tsx"),
          "utf8",
        ),
      ),
    ]);
    expect(imported.has("List")).toBe(true);
    expect(imported.has("Calendar")).toBe(true);
    for (const name of imported) {
      expect(gitlabPlugin.bitsUsed).toContain(name);
    }
    for (const name of gitlabPlugin.bitsUsed) {
      expect(STARTER.includes(name) || imported.has(name)).toBe(true);
      expect(BIT_EXPORTS).toContain(name);
    }
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("@profile-bits/integrations");
    expect(source).toContain("gitlab/payload.ts");
  });
});
