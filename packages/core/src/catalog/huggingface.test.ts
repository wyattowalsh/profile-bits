import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HUGGINGFACE_AUTH,
  HUGGINGFACE_DEFAULT_WIDGET_IDS,
  HUGGINGFACE_FAIL_WIDGET_STATUSES,
  HUGGINGFACE_IDENTITY_KEY,
  HUGGINGFACE_INTEGRATION_ID,
  HUGGINGFACE_MAX_BYTES,
  HUGGINGFACE_MISSING_TOKEN_OUTCOME,
  HUGGINGFACE_MODELS_URL,
  HUGGINGFACE_PLUGIN_ID,
  HUGGINGFACE_REDIRECT,
  HUGGINGFACE_TIMEOUT_MS,
  HUGGINGFACE_USER_AGENT,
  HUGGINGFACE_WIDGET_IDS,
  HUGGINGFACE_WIDGET_INTEGRATIONS,
  HuggingfacePluginConfigSchema,
  HuggingfaceWidgetsConfigSchema,
} from "./huggingface.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("huggingface catalog", () => {
  it("registers auth none, hf-models default, and author identity", () => {
    expect(HUGGINGFACE_PLUGIN_ID).toBe("huggingface");
    expect(HUGGINGFACE_AUTH).toBe("none");
    expect(HUGGINGFACE_INTEGRATION_ID).toBe("huggingface");
    expect(HUGGINGFACE_IDENTITY_KEY).toBe("author");
    expect(HUGGINGFACE_WIDGET_IDS).toEqual(["hf-models", "hf-likes"]);
    expect(HUGGINGFACE_DEFAULT_WIDGET_IDS).toEqual(["hf-models"]);
    expect(HUGGINGFACE_DEFAULT_WIDGET_IDS).not.toContain("hf-likes");
    expect(HUGGINGFACE_WIDGET_INTEGRATIONS["hf-models"]).toEqual([
      "huggingface",
    ]);
    expect(HUGGINGFACE_WIDGET_INTEGRATIONS["hf-likes"]).toEqual([
      "huggingface",
    ]);
    expect(HUGGINGFACE_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(HUGGINGFACE_MODELS_URL).toBe("https://huggingface.co/api/models");
    expect(HUGGINGFACE_USER_AGENT).toBe("profile-bits");
    expect(HUGGINGFACE_TIMEOUT_MS).toBe(10_000);
    expect(HUGGINGFACE_MAX_BYTES).toBe(1_048_576);
    expect(HUGGINGFACE_REDIRECT).toBe("error");
    expect(HUGGINGFACE_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses author and applies widget defaults", () => {
    expect(
      HuggingfacePluginConfigSchema.parse({ author: "meta-llama" }),
    ).toEqual({ author: "meta-llama" });
    const parsed = HuggingfacePluginConfigSchema.parse({
      author: " meta-llama ",
      widgets: {
        "hf-models": {},
        "hf-likes": { filename: "likes", animate: true },
      },
    });
    expect(parsed.author).toBe("meta-llama");
    expect(parsed.widgets?.["hf-models"]).toEqual({
      filename: "hf-models",
      animate: false,
    });
    expect(parsed.widgets?.["hf-likes"]).toEqual({
      filename: "likes",
      animate: true,
    });
  });

  it("rejects user, a slash, unknown keys, and an id list", () => {
    expect(Object.keys(HuggingfacePluginConfigSchema.shape)).toEqual([
      "author",
      "widgets",
    ]);
    expect(HuggingfacePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      HuggingfacePluginConfigSchema.safeParse({ author: "" }).success,
    ).toBe(false);
    expect(
      HuggingfacePluginConfigSchema.safeParse({ author: "org/model" }).success,
    ).toBe(false);
    expect(
      HuggingfacePluginConfigSchema.safeParse({ user: "huggingface" }).success,
    ).toBe(false);
    expect(
      HuggingfacePluginConfigSchema.safeParse({
        author: "huggingface",
        widgets: ["hf-models"],
      }).success,
    ).toBe(false);
    expect(
      HuggingfaceWidgetsConfigSchema.safeParse(["hf-models"]).success,
    ).toBe(false);
    expect(
      HuggingfacePluginConfigSchema.safeParse({
        author: "huggingface",
        widgets: { "hf-models": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "huggingface.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
