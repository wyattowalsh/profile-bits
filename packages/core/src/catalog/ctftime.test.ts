import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CTFTIME_AUTH,
  CTFTIME_DEFAULT_WIDGET_IDS,
  CTFTIME_FAIL_WIDGET_STATUSES,
  CTFTIME_HOST,
  CTFTIME_IDENTITY_KEY,
  CTFTIME_INTEGRATION_ID,
  CTFTIME_MAX_BYTES,
  CTFTIME_MISSING_TOKEN_OUTCOME,
  CTFTIME_ORIGIN,
  CTFTIME_PLUGIN_ID,
  CTFTIME_REDIRECT,
  CTFTIME_TIMEOUT_MS,
  CTFTIME_USER_AGENT,
  CTFTIME_USERS_PATH,
  CTFTIME_WIDGET_IDS,
  CTFTIME_WIDGET_INTEGRATIONS,
  CtftimePluginConfigSchema,
  CtftimeWidgetsConfigSchema,
} from "./ctftime.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("ctftime catalog", () => {
  it("registers auth none, ctftime-user default, and the ctftime integration", () => {
    expect(CTFTIME_PLUGIN_ID).toBe("ctftime");
    expect(CTFTIME_AUTH).toBe("none");
    expect(CTFTIME_INTEGRATION_ID).toBe("ctftime");
    expect(CTFTIME_IDENTITY_KEY).toBe("id");
    expect(CTFTIME_WIDGET_IDS).toEqual(["ctftime-user", "ctftime-events"]);
    expect(CTFTIME_DEFAULT_WIDGET_IDS).toEqual(["ctftime-user"]);
    expect(CTFTIME_DEFAULT_WIDGET_IDS).not.toContain("ctftime-events");
    expect(CTFTIME_WIDGET_INTEGRATIONS["ctftime-user"]).toEqual(["ctftime"]);
    expect(CTFTIME_WIDGET_INTEGRATIONS["ctftime-events"]).toEqual(["ctftime"]);
    expect(CTFTIME_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(CTFTIME_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(CTFTIME_ORIGIN).toBe("https://ctftime.org");
    expect(CTFTIME_HOST).toBe("ctftime.org");
    expect(CTFTIME_USERS_PATH).toBe("/api/v1/users");
    expect(CTFTIME_USER_AGENT).toBe("profile-bits");
    expect(CTFTIME_TIMEOUT_MS).toBe(10_000);
    expect(CTFTIME_MAX_BYTES).toBe(1_048_576);
    expect(CTFTIME_REDIRECT).toBe("error");
    expect(CTFTIME_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    expect(CtftimePluginConfigSchema.parse({ id: "1" })).toEqual({ id: "1" });
    const parsed = CtftimePluginConfigSchema.parse({
      id: "2416",
      widgets: {
        "ctftime-user": {},
        "ctftime-events": { filename: "events", animate: true },
      },
    });
    expect(parsed.widgets?.["ctftime-user"]).toEqual({
      filename: "ctftime-user",
      animate: false,
    });
    expect(parsed.widgets?.["ctftime-events"]).toEqual({
      filename: "events",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(CtftimePluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(CtftimePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(CtftimePluginConfigSchema.safeParse({ id: "" }).success).toBe(false);
    expect(
      CtftimePluginConfigSchema.safeParse({ id: "1", token: "x" }).success,
    ).toBe(false);
    expect(
      CtftimePluginConfigSchema.safeParse({
        id: "1",
        url: "https://ctftime.org",
      }).success,
    ).toBe(false);
    expect(
      CtftimePluginConfigSchema.safeParse({ id: "1", headers: {} }).success,
    ).toBe(false);
    expect(
      CtftimePluginConfigSchema.safeParse({ id: "1", bits: ["Stat"] }).success,
    ).toBe(false);
    expect(
      CtftimePluginConfigSchema.safeParse({
        id: "1",
        widgets: ["ctftime-user"],
      }).success,
    ).toBe(false);
    expect(CtftimeWidgetsConfigSchema.safeParse(["ctftime-user"]).success).toBe(
      false,
    );
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(join(catalogDir, "ctftime.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
