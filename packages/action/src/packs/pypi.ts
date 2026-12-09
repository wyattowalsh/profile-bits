import { createPypiClient } from "../../../integrations/src/pypi/client.ts";
import { buildDownloadsCard } from "../../../plugins/src/pypi/widgets/pypi-downloads/render.ts";
import { buildProjectCard } from "../../../plugins/src/pypi/widgets/pypi-project/render.ts";
import type { EnabledWidget } from "../engine.ts";
import type { CatalogPackModule } from "./shape.ts";

export const pypiPack: CatalogPackModule = {
  id: "pypi",
  widgetIds: ["pypi-downloads", "pypi-project"],
  enabledWidgets(config) {
    const widgets = config.plugins.pypi?.widgets;
    const enabled: EnabledWidget[] = [];
    if (widgets?.["pypi-downloads"] !== undefined) {
      enabled.push({
        id: "pypi-downloads",
        options: widgets["pypi-downloads"],
      });
    }
    if (widgets?.["pypi-project"] !== undefined) {
      enabled.push({ id: "pypi-project", options: widgets["pypi-project"] });
    }
    return enabled;
  },
  identity(config) {
    return config.plugins.pypi?.package?.trim() ?? "";
  },
  dataDemand: (widget) => widget,
  createClient() {
    const client = createPypiClient();
    return {
      fetchDump(identity, request) {
        if (request?.widget === "pypi-downloads") {
          return client.fetchRecent(identity, request.signal);
        }
        if (request?.widget === "pypi-project") {
          return client.fetchProject(identity, request.signal);
        }
        return client.fetchDump(identity, request?.signal);
      },
    };
  },
  async buildCard(id, dump, theme) {
    if (id === "pypi-downloads") {
      return buildDownloadsCard({ payload: dump, theme });
    }
    if (id === "pypi-project") {
      return buildProjectCard({ payload: dump, theme });
    }
    const error = new Error(`pypi pack does not render ${id}`);
    error.name = "UnhandledPypiWidgetError";
    throw error;
  },
};
