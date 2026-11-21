/**
 * Unwired Lobsters pack contract.
 * Auth none. Yaml identity key is `user`. Not registered in `types.ts`.
 * GET https://lobste.rs/~{user}.json
 * Stories: https://lobste.rs/~{user}/stories.json
 */
import { z } from "zod";

export const LOBSTERS_PLUGIN_ID = "lobsters" as const;
export const LOBSTERS_INTEGRATION_ID = "lobsters" as const;
export const LOBSTERS_AUTH = "none" as const;
/** Yaml / client identity field. The API path parameter is `{user}`. */
export const LOBSTERS_IDENTITY_KEY = "user" as const;

export const LOBSTERS_KARMA_WIDGET_ID = "lobsters-karma" as const;
export const LOBSTERS_STORIES_WIDGET_ID = "lobsters-stories" as const;

export const LOBSTERS_WIDGET_IDS = [
  LOBSTERS_KARMA_WIDGET_ID,
  LOBSTERS_STORIES_WIDGET_ID,
] as const;
export type LobstersWidgetId = (typeof LOBSTERS_WIDGET_IDS)[number];

/** Default when the pack is on and no widget list is set. */
export const LOBSTERS_PACK_DEFAULT_WIDGETS = [
  LOBSTERS_KARMA_WIDGET_ID,
] as const;

export const LOBSTERS_WIDGET_INTEGRATIONS = {
  "lobsters-karma": [LOBSTERS_INTEGRATION_ID],
  "lobsters-stories": [LOBSTERS_INTEGRATION_ID],
} as const satisfies Record<LobstersWidgetId, readonly ["lobsters"]>;

export const LOBSTERS_ORIGIN = "https://lobste.rs";
export const LOBSTERS_USER_PATH = "/~";
export const LOBSTERS_USER_URL = `${LOBSTERS_ORIGIN}${LOBSTERS_USER_PATH}`;
/** GET https://lobste.rs/~{user}.json */
export const LOBSTERS_USER_URL_TEMPLATE = "https://lobste.rs/~{user}.json";
/** GET https://lobste.rs/~{user}/stories.json */
export const LOBSTERS_STORIES_URL_TEMPLATE =
  "https://lobste.rs/~{user}/stories.json";

export const LOBSTERS_TIMEOUT_MS = 10_000;
export const LOBSTERS_MAX_BYTES = 1_048_576;
export const LOBSTERS_REDIRECT = "error" as const;

/** Public statuses that fail the widget. 403 and 429 are not backoff. */
export const LOBSTERS_FAIL_WIDGET_STATUSES = [404, 401, 403, 429] as const;

export const LOBSTERS_CARD_SIZE = { width: 480, height: 160 } as const;

export const LobstersWidgetOptionsSchema = z.strictObject({
  filename: z.string().min(1).optional(),
  animate: z.boolean().optional(),
});
export type LobstersWidgetOptions = z.infer<typeof LobstersWidgetOptionsSchema>;

export const LobstersWidgetsConfigSchema = z.strictObject({
  "lobsters-karma": LobstersWidgetOptionsSchema.optional(),
  "lobsters-stories": LobstersWidgetOptionsSchema.optional(),
});
export type LobstersWidgetsConfig = z.infer<typeof LobstersWidgetsConfigSchema>;

/** Required `user`. `widgets` omitted enables the pack default. */
export const LobstersPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: LobstersWidgetsConfigSchema.optional(),
});
export type LobstersPluginConfig = z.infer<typeof LobstersPluginConfigSchema>;

export const lobstersIntegrationIdentity = {
  id: LOBSTERS_INTEGRATION_ID,
  auth: LOBSTERS_AUTH,
  scopes: [] as const,
};

export const lobstersKarmaIdentity = {
  id: LOBSTERS_KARMA_WIDGET_ID,
  title: "Lobsters karma",
  description: "Karma for a Lobsters user.",
  integrations: [LOBSTERS_INTEGRATION_ID],
  size: LOBSTERS_CARD_SIZE,
  formats: ["svg"],
  source: "react",
} as const;

export const lobstersStoriesIdentity = {
  id: LOBSTERS_STORIES_WIDGET_ID,
  title: "Lobsters stories",
  description: "A quote or list of stories for a Lobsters user.",
  integrations: [LOBSTERS_INTEGRATION_ID],
  size: LOBSTERS_CARD_SIZE,
  formats: ["svg"],
  source: "react",
} as const;
