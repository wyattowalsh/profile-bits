import { createNpmClient } from "../../../integrations/src/npm/client.ts";
import { buildDownloadsCard } from "../../../plugins/src/npm/widgets/npm-downloads/render.ts";
import { buildPackageCard } from "../../../plugins/src/npm/widgets/npm-package/render.ts";
import type { EnabledWidget } from "../engine.ts";
import type { CatalogPackModule } from "./shape.ts";

export const npmPack: CatalogPackModule = {
  id: "npm",
  widgetIds: ["npm-downloads", "npm-package"],
  enabledWidgets(config) {
    const widgets = config.plugins.npm?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["npm-downloads"] !== undefined) {
      enabled.push({ id: "npm-downloads", options: widgets["npm-downloads"] });
    }
    if (widgets?.["npm-package"] !== undefined) {
      enabled.push({ id: "npm-package", options: widgets["npm-package"] });
    }
    return enabled;
  },
  identity(config) {
    return config.plugins.npm?.package?.trim() ?? "";
  },
  dataDemand: (widget) => widget,
  createClient() {
    const client = createNpmClient();
    return {
      fetchDump(identity, request) {
        if (request?.widget === "npm-downloads") {
          return client.fetchDownloads(identity, request.signal);
        }
        if (request?.widget === "npm-package") {
          return client.fetchPackage(identity, request.signal);
        }
        return client.fetchDump(identity, request?.signal);
      },
    };
  },
  async buildCard(id, dump, theme) {
    if (id === "npm-downloads") {
      return buildDownloadsCard({ payload: dump, theme });
    }
    if (id === "npm-package") {
      return buildPackageCard({ payload: dump, theme });
    }
    const error = new Error(`npm pack does not render ${id}`);
    error.name = "UnhandledNpmWidgetError";
    throw error;
  },
};
