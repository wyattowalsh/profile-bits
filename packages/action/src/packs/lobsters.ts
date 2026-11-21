import type { ActionInputs } from "@profile-bits/core";
import { createLobstersClient } from "../../../integrations/src/lobsters/client.ts";
import { buildKarmaCard } from "../../../plugins/src/lobsters/widgets/lobsters-karma/render.ts";
import { buildStoriesCard } from "../../../plugins/src/lobsters/widgets/lobsters-stories/render.ts";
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

export const lobstersPack: CatalogPackModule = {
  id: "lobsters",
  widgetIds: ["lobsters-karma", "lobsters-stories"],
  enabledWidgets(config) {
    const widgets = config.plugins.lobsters?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["lobsters-karma"] !== undefined) {
      enabled.push({
        id: "lobsters-karma",
        options: widgets["lobsters-karma"],
      });
    }
    if (widgets?.["lobsters-stories"] !== undefined) {
      enabled.push({
        id: "lobsters-stories",
        options: widgets["lobsters-stories"],
      });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.lobsters?.user, inputs.user);
  },
  createClient() {
    return createLobstersClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "lobsters-karma") {
      return buildKarmaCard({ payload: dump, theme });
    }
    if (id === "lobsters-stories") {
      return buildStoriesCard({ payload: dump, theme });
    }
    const error = new Error(`lobsters pack does not render ${id}`);
    error.name = "UnhandledLobstersWidgetError";
    throw error;
  },
};
