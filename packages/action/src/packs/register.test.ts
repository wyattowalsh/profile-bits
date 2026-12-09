import { Buffer } from "node:buffer";
import { ActionInputsSchema, parseConfig } from "@profile-bits/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CATALOG_PACKS,
  catalogEnabledWidgets,
  createCatalogRenderWidget,
} from "./register.ts";

const inputs = ActionInputsSchema.parse({
  user: "fixture-user",
  github_token: "fixture-token",
  output_action: "none",
});
const capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};
const packagePacks = new Set(["crates", "npm", "pypi"]);

describe("catalog render dispatch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(CATALOG_PACKS)(
    "encodes both $id widgets as PNG with one load per data demand",
    async (pack) => {
      const fetchDump = vi.fn(async () => ({}));
      const createClient = vi.spyOn(pack, "createClient").mockReturnValue({
        fetchDump,
      });
      const widgetYaml = pack.widgetIds.map(
        (id) => `      ${id}: { filename: '${id}-fixture' }`,
      );
      const packagePack = packagePacks.has(pack.id);
      const config = parseConfig({
        yaml: [
          "version: 1",
          "format: png",
          "plugins:",
          `  ${pack.id}:`,
          packagePack
            ? "    package: fixture-package"
            : "    user: fixture-user",
          "    widgets:",
          ...widgetYaml,
        ].join("\n"),
      });
      const scheduled = catalogEnabledWidgets(config);
      expect(scheduled.map(({ id }) => id).sort()).toEqual(
        [...pack.widgetIds].sort(),
      );
      const render = createCatalogRenderWidget();
      const outcomes = await Promise.all(
        scheduled.map((widget) =>
          render({ ...widget, config, inputs, capabilities, theme: "dark" }),
        ),
      );
      for (const result of outcomes) {
        expect(result.outcome).toBe("render");
        expect(result.files).toHaveLength(1);
        const file = result.files?.[0];
        expect(file?.path).toBe(`${result.id}-fixture.png`);
        if (!(file?.contents instanceof Uint8Array)) {
          throw new Error(`expected PNG bytes for ${result.id}`);
        }
        const bytes = Buffer.from(file.contents);
        expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
        expect(bytes.readUInt32BE(16)).toBe(480);
        expect(bytes.readUInt32BE(20)).toBe(160);
      }
      expect(createClient).toHaveBeenCalledOnce();
      const identity = packagePack ? "fixture-package" : "fixture-user";
      if (pack.dataDemand === undefined) {
        expect(fetchDump).toHaveBeenCalledExactlyOnceWith(identity);
      } else {
        expect(fetchDump).toHaveBeenCalledTimes(pack.widgetIds.length);
        for (const widget of pack.widgetIds) {
          expect(fetchDump).toHaveBeenCalledWith(identity, { widget });
        }
      }
    },
  );
});
