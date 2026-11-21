import type { ActionInputs } from "@profile-bits/core";
import { createHackernewsClient } from "../../../integrations/src/hackernews/client.ts";
import { buildKarmaCard } from "../../../plugins/src/hackernews/widgets/hn-karma/render.ts";
import { buildStoriesCard } from "../../../plugins/src/hackernews/widgets/hn-stories/render.ts";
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

export const hackernewsPack: CatalogPackModule = {
  id: "hackernews",
  widgetIds: ["hn-karma", "hn-stories"],
  enabledWidgets(config) {
    const widgets = config.plugins.hackernews?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["hn-karma"] !== undefined) {
      enabled.push({ id: "hn-karma", options: widgets["hn-karma"] });
    }
    if (widgets?.["hn-stories"] !== undefined) {
      enabled.push({ id: "hn-stories", options: widgets["hn-stories"] });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.hackernews?.user, inputs.user);
  },
  createClient() {
    return createHackernewsClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "hn-karma") {
      return buildKarmaCard({ payload: dump, theme });
    }
    if (id === "hn-stories") {
      return buildStoriesCard({ payload: dump, theme });
    }
    const error = new Error(`hackernews pack does not render ${id}`);
    error.name = "UnhandledHackernewsWidgetError";
    throw error;
  },
};
