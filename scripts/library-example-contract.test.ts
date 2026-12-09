import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseYamlConfig } from "../packages/core/src/parse-config.ts";
import { FIRST_PARTY_PLUGIN_IDS } from "../packages/core/src/types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const examples = join(root, "examples/packs");
const files = readdirSync(examples, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /^[a-z0-9-]+\.ya?ml$/.test(entry.name))
  .map((entry) => entry.name)
  .sort();

describe("library-only provider examples", () => {
  it("indexes every example with a relative source link", () => {
    expect(files.length).toBeGreaterThan(0);
    const evidence = readFileSync(
      join(root, "goals/profile-bits-improvement/provider-evidence.md"),
      "utf8",
    );
    const linked = [
      ...evidence.matchAll(
        /\]\(\.\.\/\.\.\/examples\/packs\/([a-z0-9-]+\.ya?ml)\)/g,
      ),
    ]
      .map((entry) => entry[1])
      .sort();
    expect(linked).toEqual(files);
  });

  it.each(files)(
    "keeps %s backed by local code and excluded from strict Action YAML",
    (file) => {
      const pack = file.replace(/\.ya?ml$/, "");
      expect(FIRST_PARTY_PLUGIN_IDS).not.toContain(pack);
      for (const source of [
        `packages/core/src/catalog/${pack}.ts`,
        `packages/integrations/src/${pack}/client.ts`,
        `packages/plugins/src/${pack}/plugin.ts`,
      ]) {
        expect(existsSync(join(root, source)), source).toBe(true);
      }
      const yaml = readFileSync(join(examples, file), "utf8");
      expect(() => parseYamlConfig(yaml)).toThrow(
        `Unrecognized key: "${pack}"`,
      );
    },
  );
});
