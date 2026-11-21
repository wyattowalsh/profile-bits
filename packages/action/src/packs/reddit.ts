import type { ActionInputs } from "@profile-bits/core";
import { createRedditClient } from "../../../integrations/src/reddit/client.ts";
import { buildRedditKarmaCard } from "../../../plugins/src/reddit/widgets/reddit-karma/render.ts";
import { buildRedditPostsCard } from "../../../plugins/src/reddit/widgets/reddit-posts/render.ts";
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

export const redditPack: CatalogPackModule = {
  id: "reddit",
  widgetIds: ["reddit-karma", "reddit-posts"],
  enabledWidgets(config) {
    const widgets = config.plugins.reddit?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["reddit-karma"] !== undefined) {
      enabled.push({ id: "reddit-karma", options: widgets["reddit-karma"] });
    }
    if (widgets?.["reddit-posts"] !== undefined) {
      enabled.push({ id: "reddit-posts", options: widgets["reddit-posts"] });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.reddit?.user, inputs.user);
  },
  createClient() {
    return createRedditClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "reddit-karma") {
      return buildRedditKarmaCard({ payload: dump, theme });
    }
    if (id === "reddit-posts") {
      return buildRedditPostsCard({ payload: dump, theme });
    }
    const error = new Error(`reddit pack does not render ${id}`);
    error.name = "UnhandledRedditWidgetError";
    throw error;
  },
};
