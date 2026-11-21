import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  STACKEXCHANGE_AUTH,
  STACKEXCHANGE_DEFAULT_WIDGET_IDS,
  STACKEXCHANGE_FAIL_WIDGET_STATUSES,
  STACKEXCHANGE_HOST,
  STACKEXCHANGE_IDENTITY_KEY,
  STACKEXCHANGE_INTEGRATION_ID,
  STACKEXCHANGE_MAX_BYTES,
  STACKEXCHANGE_MISSING_TOKEN_OUTCOME,
  STACKEXCHANGE_ORIGIN,
  STACKEXCHANGE_PLUGIN_ID,
  STACKEXCHANGE_REDIRECT,
  STACKEXCHANGE_SITE,
  STACKEXCHANGE_TIMEOUT_MS,
  STACKEXCHANGE_USER_AGENT,
  STACKEXCHANGE_WIDGET_IDS,
  STACKEXCHANGE_WIDGET_INTEGRATIONS,
  StackexchangePluginConfigSchema,
  StackexchangeWidgetsConfigSchema,
} from "./stackexchange.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("stackexchange catalog", () => {
  it("registers required query-key auth and the stack-reputation default", () => {
    expect(STACKEXCHANGE_PLUGIN_ID).toBe("stackexchange");
    expect(STACKEXCHANGE_AUTH).toBe("required");
    expect(STACKEXCHANGE_INTEGRATION_ID).toBe("stackexchange");
    expect(STACKEXCHANGE_IDENTITY_KEY).toBe("id");
    expect(STACKEXCHANGE_SITE).toBe("stackoverflow");
    expect(STACKEXCHANGE_WIDGET_IDS).toEqual([
      "stack-reputation",
      "stack-answers",
    ]);
    expect(STACKEXCHANGE_WIDGET_IDS).not.toContain("stackexchange-reputation");
    expect(STACKEXCHANGE_DEFAULT_WIDGET_IDS).toEqual(["stack-reputation"]);
    expect(STACKEXCHANGE_DEFAULT_WIDGET_IDS).not.toContain("stack-answers");
    expect(STACKEXCHANGE_WIDGET_INTEGRATIONS["stack-reputation"]).toEqual([
      "stackexchange",
    ]);
    expect(STACKEXCHANGE_WIDGET_INTEGRATIONS["stack-answers"]).toEqual([
      "stackexchange",
    ]);
    expect(STACKEXCHANGE_MISSING_TOKEN_OUTCOME).toBe("fail_job");
    expect(STACKEXCHANGE_ORIGIN).toBe("https://api.stackexchange.com");
    expect(STACKEXCHANGE_HOST).toBe("api.stackexchange.com");
    expect(STACKEXCHANGE_USER_AGENT).toBe("profile-bits");
    expect(STACKEXCHANGE_TIMEOUT_MS).toBe(10_000);
    expect(STACKEXCHANGE_MAX_BYTES).toBe(1_048_576);
    expect(STACKEXCHANGE_REDIRECT).toBe("error");
    expect(STACKEXCHANGE_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    expect(StackexchangePluginConfigSchema.parse({ id: "1" })).toEqual({
      id: "1",
    });
    const parsed = StackexchangePluginConfigSchema.parse({
      id: "22656",
      token_env: "STACKEXCHANGE_TOKEN",
      widgets: {
        "stack-reputation": {},
        "stack-answers": { filename: "answers", animate: true },
      },
    });
    expect(parsed.token_env).toBe("STACKEXCHANGE_TOKEN");
    expect(parsed.widgets?.["stack-reputation"]).toEqual({
      filename: "stack-reputation",
      animate: false,
    });
    expect(parsed.widgets?.["stack-answers"]).toEqual({
      filename: "answers",
      animate: true,
    });
  });

  it("rejects site, an empty id, unknown keys, and an id list", () => {
    expect(Object.keys(StackexchangePluginConfigSchema.shape)).toEqual([
      "id",
      "token_env",
      "widgets",
    ]);
    expect(StackexchangePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(StackexchangePluginConfigSchema.safeParse({ id: "" }).success).toBe(
      false,
    );
    expect(
      StackexchangePluginConfigSchema.safeParse({
        id: "1",
        site: "stackoverflow",
      }).success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({ id: "1", key: "x" }).success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({ id: "1", url: "https://x" })
        .success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({ id: "1", headers: {} })
        .success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({ id: "1", bits: ["Stat"] })
        .success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({
        id: "1",
        widgets: ["stack-reputation"],
      }).success,
    ).toBe(false);
    expect(
      StackexchangeWidgetsConfigSchema.safeParse(["stack-reputation"]).success,
    ).toBe(false);
    expect(
      StackexchangePluginConfigSchema.safeParse({
        id: "1",
        widgets: { "stackexchange-reputation": {} },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "stackexchange.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toMatch(/site:\s*z\./);
  });
});
