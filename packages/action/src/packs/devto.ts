import type { ActionInputs } from "@profile-bits/core";
import { createDevtoClient } from "../../../integrations/src/devto/client.ts";
import { buildArticlesCard } from "../../../plugins/src/devto/widgets/devto-articles/render.ts";
import { buildReactionsCard } from "../../../plugins/src/devto/widgets/devto-reactions/render.ts";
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

export const devtoPack: CatalogPackModule = {
  id: "devto",
  widgetIds: ["devto-articles", "devto-reactions"],
  enabledWidgets(config) {
    const widgets = config.plugins.devto?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["devto-articles"] !== undefined) {
      enabled.push({
        id: "devto-articles",
        options: widgets["devto-articles"],
      });
    }
    if (widgets?.["devto-reactions"] !== undefined) {
      enabled.push({
        id: "devto-reactions",
        options: widgets["devto-reactions"],
      });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.devto?.user, inputs.user);
  },
  createClient() {
    return createDevtoClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "devto-articles") {
      return buildArticlesCard({ payload: dump, theme });
    }
    if (id === "devto-reactions") {
      return buildReactionsCard({ payload: dump, theme });
    }
    const error = new Error(`devto pack does not render ${id}`);
    error.name = "UnhandledDevtoWidgetError";
    throw error;
  },
};
