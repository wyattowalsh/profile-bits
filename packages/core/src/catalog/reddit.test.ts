import { describe, expect, it } from "vitest";
import { CARD_HEIGHT, CARD_WIDTH } from "../types.js";
import {
  REDDIT_AUTH,
  REDDIT_CARD_SIZE,
  REDDIT_FAIL_WIDGET_STATUSES,
  REDDIT_IDENTITY_KEY,
  REDDIT_INTEGRATION_ID,
  REDDIT_MAX_BYTES,
  REDDIT_PACK_DEFAULT_WIDGETS,
  REDDIT_PLUGIN_ID,
  REDDIT_REDIRECT,
  REDDIT_TIMEOUT_MS,
  REDDIT_USER_AGENT,
  REDDIT_WIDGET_IDS,
  REDDIT_WIDGET_INTEGRATIONS,
  RedditPluginConfigSchema,
  redditAboutUrl,
  redditIntegrationIdentity,
  redditKarmaIdentity,
  redditPostsIdentity,
  redditSubmittedUrl,
} from "./reddit.js";

describe("reddit catalog", () => {
  it("keeps auth none and the user identity key", () => {
    expect(REDDIT_PLUGIN_ID).toBe("reddit");
    expect(REDDIT_INTEGRATION_ID).toBe("reddit");
    expect(REDDIT_AUTH).toBe("none");
    expect(REDDIT_USER_AGENT).toBe("profile-bits");
    expect(REDDIT_TIMEOUT_MS).toBe(10_000);
    expect(REDDIT_MAX_BYTES).toBe(1_048_576);
    expect(REDDIT_REDIRECT).toBe("error");
    expect(REDDIT_FAIL_WIDGET_STATUSES).toEqual([404, 401, 403, 429]);
    expect(redditAboutUrl("spez")).toBe(
      "https://www.reddit.com/user/spez/about.json",
    );
    expect(redditSubmittedUrl("spez")).toBe(
      "https://www.reddit.com/user/spez/submitted.json",
    );
    expect(redditIntegrationIdentity).toEqual({
      id: "reddit",
      auth: "none",
      scopes: [],
    });
    expect(REDDIT_IDENTITY_KEY).toBe("user");
    expect(Object.keys(RedditPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(RedditPluginConfigSchema.parse({ user: "spez" })).toEqual({
      user: "spez",
    });
    expect(RedditPluginConfigSchema.safeParse({}).success).toBe(true);
    expect(
      RedditPluginConfigSchema.safeParse({ token_env: "REDDIT_TOKEN" }).success,
    ).toBe(false);
    expect(
      RedditPluginConfigSchema.safeParse({ username: "spez" }).success,
    ).toBe(false);
    expect(RedditPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
  });

  it("defaults the pack to reddit-karma and keeps reddit-posts opt-in", () => {
    expect(REDDIT_WIDGET_IDS).toEqual(["reddit-karma", "reddit-posts"]);
    expect(REDDIT_PACK_DEFAULT_WIDGETS).toEqual(["reddit-karma"]);
    expect(REDDIT_PACK_DEFAULT_WIDGETS).not.toContain("reddit-posts");
    expect(REDDIT_WIDGET_INTEGRATIONS["reddit-karma"]).toEqual(["reddit"]);
    expect(REDDIT_WIDGET_INTEGRATIONS["reddit-posts"]).toEqual(["reddit"]);
    expect(
      RedditPluginConfigSchema.parse({
        user: "spez",
        widgets: { "reddit-karma": {} },
      }),
    ).toEqual({
      user: "spez",
      widgets: {
        "reddit-karma": { filename: "reddit-karma", animate: false },
      },
    });
    expect(
      RedditPluginConfigSchema.parse({
        widgets: { "reddit-posts": { filename: "posts" } },
      }).widgets,
    ).toEqual({
      "reddit-posts": { filename: "posts", animate: false },
    });
    expect(
      RedditPluginConfigSchema.safeParse({
        widgets: { karma: {} },
      }).success,
    ).toBe(false);
  });

  it("pins both widgets to a 480×160 card", () => {
    expect(REDDIT_CARD_SIZE).toEqual({
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    });
    expect(redditKarmaIdentity.size).toEqual(REDDIT_CARD_SIZE);
    expect(redditPostsIdentity.size).toEqual(REDDIT_CARD_SIZE);
    expect(redditKarmaIdentity.integrations).toEqual(["reddit"]);
    expect(redditPostsIdentity.integrations).toEqual(["reddit"]);
    expect(redditKarmaIdentity.source).toBe("react");
    expect(redditPostsIdentity.source).toBe("react");
  });
});
