import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  LAUNCHPAD_AUTH,
  LAUNCHPAD_DEFAULT_WIDGET_IDS,
  LAUNCHPAD_FAIL_WIDGET_STATUSES,
  LAUNCHPAD_IDENTITY_KEY,
  LAUNCHPAD_INTEGRATION_ID,
  LAUNCHPAD_MAX_BYTES,
  LAUNCHPAD_MISSING_TOKEN_OUTCOME,
  LAUNCHPAD_ORIGIN,
  LAUNCHPAD_PLUGIN_ID,
  LAUNCHPAD_REDIRECT,
  LAUNCHPAD_TIMEOUT_MS,
  LAUNCHPAD_WIDGET_IDS,
  LAUNCHPAD_WIDGET_INTEGRATIONS,
  LaunchpadPluginConfigSchema,
  LaunchpadWidgetsConfigSchema,
} from "./launchpad.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("launchpad catalog", () => {
  it("registers auth none, launchpad-user default, and the integration", () => {
    expect(LAUNCHPAD_PLUGIN_ID).toBe("launchpad");
    expect(LAUNCHPAD_AUTH).toBe("none");
    expect(LAUNCHPAD_INTEGRATION_ID).toBe("launchpad");
    expect(LAUNCHPAD_IDENTITY_KEY).toBe("user");
    expect(LAUNCHPAD_WIDGET_IDS).toEqual(["launchpad-user", "launchpad-ppas"]);
    expect(LAUNCHPAD_DEFAULT_WIDGET_IDS).toEqual(["launchpad-user"]);
    expect(LAUNCHPAD_DEFAULT_WIDGET_IDS).not.toContain("launchpad-ppas");
    expect(LAUNCHPAD_WIDGET_INTEGRATIONS["launchpad-user"]).toEqual([
      "launchpad",
    ]);
    expect(LAUNCHPAD_WIDGET_INTEGRATIONS["launchpad-ppas"]).toEqual([
      "launchpad",
    ]);
    expect(LAUNCHPAD_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(LAUNCHPAD_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(LAUNCHPAD_ORIGIN).toBe("https://api.launchpad.net");
    expect(LAUNCHPAD_TIMEOUT_MS).toBe(10_000);
    expect(LAUNCHPAD_MAX_BYTES).toBe(1_048_576);
    expect(LAUNCHPAD_REDIRECT).toBe("error");
    expect(LAUNCHPAD_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = LaunchpadPluginConfigSchema.parse({ user: "sabdfl" });
    expect(userOnly).toEqual({ user: "sabdfl" });
    const parsed = LaunchpadPluginConfigSchema.parse({
      user: "sabdfl",
      widgets: {
        "launchpad-user": {},
        "launchpad-ppas": { filename: "ppas", animate: true },
      },
    });
    expect(parsed.widgets?.["launchpad-user"]).toEqual({
      filename: "launchpad-user",
      animate: false,
    });
    expect(parsed.widgets?.["launchpad-ppas"]).toEqual({
      filename: "ppas",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(LaunchpadPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(LaunchpadPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(LaunchpadPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      LaunchpadPluginConfigSchema.safeParse({ user: "sabdfl", token: "x" })
        .success,
    ).toBe(false);
    expect(
      LaunchpadPluginConfigSchema.safeParse({
        user: "sabdfl",
        widgets: ["launchpad-user"],
      }).success,
    ).toBe(false);
    expect(
      LaunchpadWidgetsConfigSchema.safeParse(["launchpad-user"]).success,
    ).toBe(false);
    expect(
      LaunchpadPluginConfigSchema.safeParse({
        user: "sabdfl",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      LaunchpadPluginConfigSchema.safeParse({
        user: "sabdfl",
        widgets: {
          "launchpad-user": { limit: 3, url: "https://evil.example" },
        },
      }).success,
    ).toBe(false);
    expect(
      LaunchpadPluginConfigSchema.safeParse({
        user: "sabdfl",
        widgets: { "launchpad-user": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "launchpad.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"launchpad-user"');
    expect(catalogSource).toContain('"launchpad-ppas"');
  });
});
