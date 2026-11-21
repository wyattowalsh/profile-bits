import type { ActionInputs } from "@profile-bits/core";
import { createCodewarsClient } from "../../../integrations/src/codewars/client.ts";
import { buildHonorCard } from "../../../plugins/src/codewars/widgets/codewars-honor/render.ts";
import { buildKataCard } from "../../../plugins/src/codewars/widgets/codewars-kata/render.ts";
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

export const codewarsPack: CatalogPackModule = {
  id: "codewars",
  widgetIds: ["codewars-honor", "codewars-kata"],
  enabledWidgets(config) {
    const widgets = config.plugins.codewars?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["codewars-honor"] !== undefined) {
      enabled.push({
        id: "codewars-honor",
        options: widgets["codewars-honor"],
      });
    }
    if (widgets?.["codewars-kata"] !== undefined) {
      enabled.push({ id: "codewars-kata", options: widgets["codewars-kata"] });
    }
    return enabled;
  },
  identity(config, inputs: ActionInputs) {
    return readUser(config.plugins.codewars?.user, inputs.user);
  },
  createClient() {
    return createCodewarsClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "codewars-honor") {
      return buildHonorCard({ payload: dump, theme });
    }
    if (id === "codewars-kata") {
      return buildKataCard({ payload: dump, theme });
    }
    const error = new Error(`codewars pack does not render ${id}`);
    error.name = "UnhandledCodewarsWidgetError";
    throw error;
  },
};
