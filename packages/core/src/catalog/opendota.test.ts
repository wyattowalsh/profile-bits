import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  OPENDOTA_AUTH,
  OPENDOTA_DEFAULT_WIDGET_IDS,
  OPENDOTA_FAIL_WIDGET_STATUSES,
  OPENDOTA_HOST,
  OPENDOTA_IDENTITY_KEY,
  OPENDOTA_INTEGRATION_ID,
  OPENDOTA_MAX_BYTES,
  OPENDOTA_MISSING_TOKEN_OUTCOME,
  OPENDOTA_ORIGIN,
  OPENDOTA_PLUGIN_ID,
  OPENDOTA_REDIRECT,
  OPENDOTA_TIMEOUT_MS,
  OPENDOTA_USER_AGENT,
  OPENDOTA_WIDGET_IDS,
  OPENDOTA_WIDGET_INTEGRATIONS,
  OpendotaPluginConfigSchema,
  OpendotaWidgetsConfigSchema,
} from "./opendota.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("opendota catalog", () => {
  it("registers auth none, opendota-player default, and the opendota integration", () => {
    expect(OPENDOTA_PLUGIN_ID).toBe("opendota");
    expect(OPENDOTA_AUTH).toBe("none");
    expect(OPENDOTA_INTEGRATION_ID).toBe("opendota");
    expect(OPENDOTA_IDENTITY_KEY).toBe("id");
    expect(OPENDOTA_WIDGET_IDS).toEqual(["opendota-player", "opendota-heroes"]);
    expect(OPENDOTA_DEFAULT_WIDGET_IDS).toEqual(["opendota-player"]);
    expect(OPENDOTA_DEFAULT_WIDGET_IDS).not.toContain("opendota-heroes");
    expect(OPENDOTA_WIDGET_INTEGRATIONS["opendota-player"]).toEqual([
      "opendota",
    ]);
    expect(OPENDOTA_WIDGET_INTEGRATIONS["opendota-heroes"]).toEqual([
      "opendota",
    ]);
    expect(OPENDOTA_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(OPENDOTA_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(OPENDOTA_USER_AGENT).toBe("profile-bits");
    expect(OPENDOTA_HOST).toBe("api.opendota.com");
    expect(OPENDOTA_ORIGIN).toBe("https://api.opendota.com");
    expect(OPENDOTA_TIMEOUT_MS).toBe(10_000);
    expect(OPENDOTA_MAX_BYTES).toBe(1_048_576);
    expect(OPENDOTA_REDIRECT).toBe("error");
    expect(OPENDOTA_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    const idOnly = OpendotaPluginConfigSchema.parse({ id: "1" });
    expect(idOnly).toEqual({ id: "1" });

    const parsed = OpendotaPluginConfigSchema.parse({
      id: "1",
      widgets: {
        "opendota-player": {},
        "opendota-heroes": { filename: "heroes", animate: true },
      },
    });
    expect(parsed.widgets?.["opendota-player"]).toEqual({
      filename: "opendota-player",
      animate: false,
    });
    expect(parsed.widgets?.["opendota-heroes"]).toEqual({
      filename: "heroes",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(OpendotaPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(OpendotaPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(OpendotaPluginConfigSchema.safeParse({ id: "" }).success).toBe(
      false,
    );
    expect(
      OpendotaPluginConfigSchema.safeParse({ id: "1", token: "x" }).success,
    ).toBe(false);
    expect(
      OpendotaPluginConfigSchema.safeParse({ id: "1", token_env: "X" }).success,
    ).toBe(false);
    expect(
      OpendotaPluginConfigSchema.safeParse({
        id: "1",
        widgets: ["opendota-player"],
      }).success,
    ).toBe(false);
    expect(
      OpendotaWidgetsConfigSchema.safeParse(["opendota-player"]).success,
    ).toBe(false);
    expect(
      OpendotaPluginConfigSchema.safeParse({
        id: "1",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      OpendotaPluginConfigSchema.safeParse({
        id: "1",
        widgets: { "opendota-player": { limit: 3 } },
      }).success,
    ).toBe(false);
    expect(
      OpendotaPluginConfigSchema.safeParse({
        id: "1",
        widgets: { "opendota-extra": {} },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "opendota.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(Object.keys(OpendotaWidgetsConfigSchema.shape)).toEqual([
      "opendota-player",
      "opendota-heroes",
    ]);
  });
});
