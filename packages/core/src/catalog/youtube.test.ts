import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  YOUTUBE_AUTH,
  YOUTUBE_CHANNELS_PATH,
  YOUTUBE_DEFAULT_WIDGET_IDS,
  YOUTUBE_FAIL_WIDGET_STATUSES,
  YOUTUBE_HOST,
  YOUTUBE_IDENTITY_KEY,
  YOUTUBE_INTEGRATION_ID,
  YOUTUBE_MAX_BYTES,
  YOUTUBE_MISSING_TOKEN_OUTCOME,
  YOUTUBE_ORIGIN,
  YOUTUBE_PLUGIN_ID,
  YOUTUBE_REDIRECT,
  YOUTUBE_SEARCH_PATH,
  YOUTUBE_TIMEOUT_MS,
  YOUTUBE_USER_AGENT,
  YOUTUBE_WIDGET_IDS,
  YOUTUBE_WIDGET_INTEGRATIONS,
  YoutubePluginConfigSchema,
  YoutubeWidgetsConfigSchema,
} from "./youtube.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("youtube catalog", () => {
  it("registers required query-key auth and the youtube-channel default", () => {
    expect(YOUTUBE_PLUGIN_ID).toBe("youtube");
    expect(YOUTUBE_AUTH).toBe("required");
    expect(YOUTUBE_INTEGRATION_ID).toBe("youtube");
    expect(YOUTUBE_IDENTITY_KEY).toBe("channel");
    expect(YOUTUBE_WIDGET_IDS).toEqual(["youtube-channel", "youtube-uploads"]);
    expect(YOUTUBE_DEFAULT_WIDGET_IDS).toEqual(["youtube-channel"]);
    expect(YOUTUBE_DEFAULT_WIDGET_IDS).not.toContain("youtube-uploads");
    expect(YOUTUBE_WIDGET_INTEGRATIONS["youtube-channel"]).toEqual(["youtube"]);
    expect(YOUTUBE_WIDGET_INTEGRATIONS["youtube-uploads"]).toEqual(["youtube"]);
    expect(YOUTUBE_MISSING_TOKEN_OUTCOME).toBe("fail_job");
    expect(YOUTUBE_ORIGIN).toBe("https://www.googleapis.com");
    expect(YOUTUBE_HOST).toBe("www.googleapis.com");
    expect(YOUTUBE_CHANNELS_PATH).toBe("/youtube/v3/channels");
    expect(YOUTUBE_SEARCH_PATH).toBe("/youtube/v3/search");
    expect(YOUTUBE_USER_AGENT).toBe("profile-bits");
    expect(YOUTUBE_TIMEOUT_MS).toBe(10_000);
    expect(YOUTUBE_MAX_BYTES).toBe(1_048_576);
    expect(YOUTUBE_REDIRECT).toBe("error");
    expect(YOUTUBE_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses channel and applies widget filename and animate defaults", () => {
    expect(YoutubePluginConfigSchema.parse({ channel: "UCtest" })).toEqual({
      channel: "UCtest",
    });
    const parsed = YoutubePluginConfigSchema.parse({
      channel: "UCtest",
      token_env: "YOUTUBE_TOKEN",
      widgets: {
        "youtube-channel": {},
        "youtube-uploads": { filename: "uploads", animate: true },
      },
    });
    expect(parsed.token_env).toBe("YOUTUBE_TOKEN");
    expect(parsed.widgets?.["youtube-channel"]).toEqual({
      filename: "youtube-channel",
      animate: false,
    });
    expect(parsed.widgets?.["youtube-uploads"]).toEqual({
      filename: "uploads",
      animate: true,
    });
  });

  it("rejects an empty channel, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(YoutubePluginConfigSchema.shape)).toEqual([
      "channel",
      "token_env",
      "widgets",
    ]);
    expect(YoutubePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(YoutubePluginConfigSchema.safeParse({ channel: "" }).success).toBe(
      false,
    );
    expect(
      YoutubePluginConfigSchema.safeParse({ channel: "UCtest", key: "x" })
        .success,
    ).toBe(false);
    expect(
      YoutubePluginConfigSchema.safeParse({
        channel: "UCtest",
        url: "https://www.googleapis.com",
      }).success,
    ).toBe(false);
    expect(
      YoutubePluginConfigSchema.safeParse({ channel: "UCtest", headers: {} })
        .success,
    ).toBe(false);
    expect(
      YoutubePluginConfigSchema.safeParse({
        channel: "UCtest",
        bits: ["Image"],
      }).success,
    ).toBe(false);
    expect(
      YoutubePluginConfigSchema.safeParse({
        channel: "UCtest",
        widgets: ["youtube-channel"],
      }).success,
    ).toBe(false);
    expect(
      YoutubeWidgetsConfigSchema.safeParse(["youtube-channel"]).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(join(catalogDir, "youtube.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
