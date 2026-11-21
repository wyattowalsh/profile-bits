import { describe, expect, it } from "vitest";
import { CARD_HEIGHT, CARD_WIDTH } from "../types.js";
import {
  LOBSTERS_AUTH,
  LOBSTERS_CARD_SIZE,
  LOBSTERS_FAIL_WIDGET_STATUSES,
  LOBSTERS_IDENTITY_KEY,
  LOBSTERS_INTEGRATION_ID,
  LOBSTERS_MAX_BYTES,
  LOBSTERS_PACK_DEFAULT_WIDGETS,
  LOBSTERS_PLUGIN_ID,
  LOBSTERS_REDIRECT,
  LOBSTERS_TIMEOUT_MS,
  LOBSTERS_USER_URL,
  LOBSTERS_USER_URL_TEMPLATE,
  LOBSTERS_WIDGET_IDS,
  LOBSTERS_WIDGET_INTEGRATIONS,
  LobstersPluginConfigSchema,
  lobstersIntegrationIdentity,
  lobstersKarmaIdentity,
  lobstersStoriesIdentity,
} from "./lobsters.js";

describe("lobsters catalog", () => {
  it("declares auth none, identity user, and the public user URL", () => {
    expect(LOBSTERS_PLUGIN_ID).toBe("lobsters");
    expect(LOBSTERS_INTEGRATION_ID).toBe("lobsters");
    expect(LOBSTERS_AUTH).toBe("none");
    expect(lobstersIntegrationIdentity).toEqual({
      id: "lobsters",
      auth: "none",
      scopes: [],
    });
    expect(LOBSTERS_IDENTITY_KEY).toBe("user");
    expect(Object.keys(LobstersPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(LOBSTERS_USER_URL).toBe("https://lobste.rs/~");
    expect(LOBSTERS_USER_URL_TEMPLATE).toBe("https://lobste.rs/~{user}.json");
    expect(LOBSTERS_TIMEOUT_MS).toBe(10_000);
    expect(LOBSTERS_MAX_BYTES).toBe(1_048_576);
    expect(LOBSTERS_REDIRECT).toBe("error");
    expect(LOBSTERS_FAIL_WIDGET_STATUSES).toEqual([404, 401, 403, 429]);
  });

  it("requires user and keeps widgets optional", () => {
    expect(LobstersPluginConfigSchema.parse({ user: "jcs" })).toEqual({
      user: "jcs",
    });
    expect(LobstersPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      LobstersPluginConfigSchema.safeParse({
        widgets: { "lobsters-karma": {} },
      }).success,
    ).toBe(false);
    expect(LobstersPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      LobstersPluginConfigSchema.safeParse({ username: "jcs" }).success,
    ).toBe(false);
    expect(
      LobstersPluginConfigSchema.safeParse({
        user: "jcs",
        token_env: "LOBSTERS_TOKEN",
      }).success,
    ).toBe(false);
  });

  it("defaults the pack to lobsters-karma and keeps stories opt-in", () => {
    expect(LOBSTERS_WIDGET_IDS).toEqual(["lobsters-karma", "lobsters-stories"]);
    expect(LOBSTERS_PACK_DEFAULT_WIDGETS).toEqual(["lobsters-karma"]);
    expect(LOBSTERS_PACK_DEFAULT_WIDGETS).not.toContain("lobsters-stories");
    expect(LOBSTERS_WIDGET_INTEGRATIONS["lobsters-karma"]).toEqual([
      "lobsters",
    ]);
    expect(LOBSTERS_WIDGET_INTEGRATIONS["lobsters-stories"]).toEqual([
      "lobsters",
    ]);
    expect(
      LobstersPluginConfigSchema.parse({
        user: "jcs",
        widgets: {
          "lobsters-karma": { filename: "karma", animate: false },
          "lobsters-stories": { animate: true },
        },
      }),
    ).toEqual({
      user: "jcs",
      widgets: {
        "lobsters-karma": { filename: "karma", animate: false },
        "lobsters-stories": { animate: true },
      },
    });
    expect(
      LobstersPluginConfigSchema.parse({
        user: "jcs",
        widgets: { "lobsters-karma": {}, "lobsters-stories": {} },
      }),
    ).toEqual({
      user: "jcs",
      widgets: { "lobsters-karma": {}, "lobsters-stories": {} },
    });
    expect(
      LobstersPluginConfigSchema.safeParse({
        user: "jcs",
        widgets: { karma: {} },
      }).success,
    ).toBe(false);
    expect(
      LobstersPluginConfigSchema.safeParse({
        user: "jcs",
        widgets: { "lobsters-karma": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("pins both widgets to a 480×160 card", () => {
    expect(LOBSTERS_CARD_SIZE).toEqual({
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    });
    expect(lobstersKarmaIdentity.size).toEqual(LOBSTERS_CARD_SIZE);
    expect(lobstersStoriesIdentity.size).toEqual(LOBSTERS_CARD_SIZE);
    expect(lobstersKarmaIdentity.integrations).toEqual(["lobsters"]);
    expect(lobstersStoriesIdentity.integrations).toEqual(["lobsters"]);
    expect(lobstersKarmaIdentity.source).toBe("react");
    expect(lobstersStoriesIdentity.source).toBe("react");
  });
});
