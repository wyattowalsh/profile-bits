import type { ActionInputs } from "@profile-bits/core";
import { createBlueskyClient } from "../../../integrations/src/bluesky/client.ts";
import { buildPostsCard } from "../../../plugins/src/bluesky/widgets/bsky-posts/render.ts";
import { buildProfileCard } from "../../../plugins/src/bluesky/widgets/bsky-profile/render.ts";
import type { EnabledWidget } from "../engine.ts";
import type { CatalogPackModule } from "./shape.ts";

function readUser(
  explicit: string | undefined,
  actionUser: string | undefined,
): string {
  const named = explicit?.trim() ?? "";
  if (named !== "") {
    return named;
  }
  return actionUser?.trim() ?? "";
}

export const blueskyPack: CatalogPackModule = {
  id: "bluesky",
  widgetIds: ["bsky-profile", "bsky-posts"],
  enabledWidgets(config) {
    const widgets = config.plugins.bluesky?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["bsky-profile"] !== undefined) {
      enabled.push({ id: "bsky-profile", options: widgets["bsky-profile"] });
    }
    if (widgets?.["bsky-posts"] !== undefined) {
      enabled.push({ id: "bsky-posts", options: widgets["bsky-posts"] });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.bluesky?.user, inputs.user);
  },
  createClient() {
    return createBlueskyClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "bsky-profile") {
      return buildProfileCard({ payload: dump, theme });
    }
    if (id === "bsky-posts") {
      return buildPostsCard({ payload: dump, theme });
    }
    const error = new Error(`bluesky pack does not render ${id}`);
    error.name = "UnhandledBlueskyWidgetError";
    throw error;
  },
};
