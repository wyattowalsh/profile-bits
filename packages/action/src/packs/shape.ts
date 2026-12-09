import type {
  ActionInputs,
  Config,
  ThemeMember,
  WidgetId,
} from "@profile-bits/core";
import type { Node } from "@profile-bits/renderer";
import type { EnabledWidget } from "../engine.ts";

type CatalogDataRequest = {
  widget: WidgetId;
  signal?: AbortSignal | undefined;
};

/**
 * One built catalog pack the Action can schedule.
 * Lists its widget ids, reads enabled widgets from Config, builds one client,
 * and builds one widget card from that client's dump.
 */
export type CatalogPackModule = {
  readonly id: string;
  readonly widgetIds: readonly WidgetId[];
  enabledWidgets(config: Config): EnabledWidget[];
  identity(config: Config, inputs: ActionInputs): string;
  /** Widgets that need distinct sources should return distinct demand keys. */
  dataDemand?(widget: WidgetId): string;
  createClient(): {
    fetchDump(identity: string, request?: CatalogDataRequest): Promise<unknown>;
  };
  buildCard(
    id: WidgetId,
    dump: unknown,
    theme: ThemeMember["theme"],
  ): Promise<Node>;
};
