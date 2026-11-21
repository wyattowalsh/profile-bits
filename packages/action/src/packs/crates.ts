import { createCratesClient } from "../../../integrations/src/crates/client.ts";
import { buildCrateCard } from "../../../plugins/src/crates/widgets/crates-crate/render.ts";
import { buildDownloadsCard } from "../../../plugins/src/crates/widgets/crates-downloads/render.ts";
import type { EnabledWidget } from "../engine.ts";
import type { CatalogPackModule } from "./shape.ts";

export const cratesPack: CatalogPackModule = {
  id: "crates",
  widgetIds: ["crates-downloads", "crates-crate"],
  enabledWidgets(config) {
    const widgets = config.plugins.crates?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["crates-downloads"] !== undefined) {
      enabled.push({
        id: "crates-downloads",
        options: widgets["crates-downloads"],
      });
    }
    if (widgets?.["crates-crate"] !== undefined) {
      enabled.push({ id: "crates-crate", options: widgets["crates-crate"] });
    }
    return enabled;
  },
  identity(config) {
    return config.plugins.crates?.package?.trim() ?? "";
  },
  createClient() {
    return createCratesClient();
  },
  async buildCard(id, dump, theme) {
    if (id === "crates-downloads") {
      return buildDownloadsCard({ payload: dump, theme });
    }
    if (id === "crates-crate") {
      return buildCrateCard({ payload: dump, theme });
    }
    const error = new Error(`crates pack does not render ${id}`);
    error.name = "UnhandledCratesWidgetError";
    throw error;
  },
};
