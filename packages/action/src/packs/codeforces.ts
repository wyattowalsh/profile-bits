import type { ActionInputs } from "@profile-bits/core";
import { createCodeforcesClient } from "../../../integrations/src/codeforces/client.ts";
import { buildContestsCard } from "../../../plugins/src/codeforces/widgets/codeforces-contests/render.ts";
import { buildRatingCard } from "../../../plugins/src/codeforces/widgets/codeforces-rating/render.ts";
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

export const codeforcesPack: CatalogPackModule = {
  id: "codeforces",
  widgetIds: ["codeforces-rating", "codeforces-contests"],
  enabledWidgets(config) {
    const widgets = config.plugins.codeforces?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["codeforces-rating"] !== undefined) {
      enabled.push({
        id: "codeforces-rating",
        options: widgets["codeforces-rating"],
      });
    }
    if (widgets?.["codeforces-contests"] !== undefined) {
      enabled.push({
        id: "codeforces-contests",
        options: widgets["codeforces-contests"],
      });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.codeforces?.user, inputs.user);
  },
  createClient() {
    return createCodeforcesClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "codeforces-rating") {
      return buildRatingCard({ payload: dump, theme });
    }
    if (id === "codeforces-contests") {
      return buildContestsCard({ payload: dump, theme });
    }
    const error = new Error(`codeforces pack does not render ${id}`);
    error.name = "UnhandledCodeforcesWidgetError";
    throw error;
  },
};
