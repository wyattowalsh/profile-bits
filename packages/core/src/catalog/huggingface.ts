import * as z from "zod";

/**
 * Hugging Face pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * Identity key is `author`.
 * GET https://huggingface.co/api/models
 * redirect: "error".
 */

export const HUGGINGFACE_PLUGIN_ID = "huggingface" as const;
export const HUGGINGFACE_INTEGRATION_ID = "huggingface" as const;
export const HUGGINGFACE_AUTH = "none" as const;
export const HUGGINGFACE_IDENTITY_KEY = "author" as const;
export const HUGGINGFACE_WIDGET_IDS = ["hf-models", "hf-likes"] as const;
export const HUGGINGFACE_DEFAULT_WIDGET_IDS = ["hf-models"] as const;
export const HUGGINGFACE_MISSING_TOKEN_OUTCOME = "render" as const;

export const HUGGINGFACE_WIDGET_INTEGRATIONS = {
  "hf-models": [HUGGINGFACE_INTEGRATION_ID],
  "hf-likes": [HUGGINGFACE_INTEGRATION_ID],
} as const;

export const HUGGINGFACE_ORIGIN = "https://huggingface.co";
export const HUGGINGFACE_MODELS_PATH = "/api/models";
export const HUGGINGFACE_MODELS_URL = `${HUGGINGFACE_ORIGIN}${HUGGINGFACE_MODELS_PATH}`;
export const HUGGINGFACE_USER_AGENT = "profile-bits";
export const HUGGINGFACE_TIMEOUT_MS = 10_000;
export const HUGGINGFACE_MAX_BYTES = 1_048_576;
export const HUGGINGFACE_REDIRECT = "error" as const;
export const HUGGINGFACE_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const HF_MODELS_FILENAME_DEFAULT = "hf-models";
export const HF_LIKES_FILENAME_DEFAULT = "hf-likes";
export const HUGGINGFACE_ANIMATE_DEFAULT = false;

const AuthorSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,63})$/,
    "author must be a Hugging Face name",
  );

export const HfModelsOptionsSchema = z.strictObject({
  filename: z.string().default(HF_MODELS_FILENAME_DEFAULT),
  animate: z.boolean().default(HUGGINGFACE_ANIMATE_DEFAULT),
});
export type HfModelsOptions = z.infer<typeof HfModelsOptionsSchema>;

export const HfLikesOptionsSchema = z.strictObject({
  filename: z.string().default(HF_LIKES_FILENAME_DEFAULT),
  animate: z.boolean().default(HUGGINGFACE_ANIMATE_DEFAULT),
});
export type HfLikesOptions = z.infer<typeof HfLikesOptionsSchema>;

export const HuggingfaceWidgetsConfigSchema = z.strictObject({
  "hf-models": HfModelsOptionsSchema.optional(),
  "hf-likes": HfLikesOptionsSchema.optional(),
});
export type HuggingfaceWidgetsConfig = z.infer<
  typeof HuggingfaceWidgetsConfigSchema
>;

/** Yaml `plugins.huggingface`. Identity key is `author`. */
export const HuggingfacePluginConfigSchema = z.strictObject({
  author: AuthorSchema,
  widgets: HuggingfaceWidgetsConfigSchema.optional(),
});
export type HuggingfacePluginConfig = z.infer<
  typeof HuggingfacePluginConfigSchema
>;
