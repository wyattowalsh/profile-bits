import {
  FIRST_PARTY_PLUGIN_IDS,
  FIRST_PARTY_WIDGET_IDS,
  type PluginId,
  PluginsConfigSchema,
  type WidgetId,
} from "@profile-bits/core";

export type PreviewPackDescriptor = {
  id: PluginId;
  widgets: readonly WidgetId[];
};

/** The registered candidate inventory. Preview enablement is checked separately. */
export const PREVIEW_PACK_DESCRIPTORS = FIRST_PARTY_PLUGIN_IDS.map((id) => {
  const packShape = PluginsConfigSchema.shape[id].unwrap().shape;
  const widgets = packShape.widgets;
  const widgetShape =
    "unwrap" in widgets ? widgets.unwrap().shape : widgets.shape;
  return {
    id,
    widgets: FIRST_PARTY_WIDGET_IDS.filter((widget) =>
      Object.hasOwn(widgetShape, widget),
    ),
  } satisfies PreviewPackDescriptor;
});

export function registeredWidgetsForPack(
  plugin: PluginId,
): readonly WidgetId[] {
  return (
    PREVIEW_PACK_DESCRIPTORS.find((pack) => pack.id === plugin)?.widgets ?? []
  );
}

const LEGACY_PLAYGROUND_PACKS: ReadonlySet<PluginId> = new Set([
  "github",
  "wakatime",
  "rss",
  "http",
]);

export const DYNAMIC_PLAYGROUND_PACKS = PREVIEW_PACK_DESCRIPTORS.filter(
  (pack) => !LEGACY_PLAYGROUND_PACKS.has(pack.id),
);

export function dynamicPlaygroundPack(
  plugin: string,
): PreviewPackDescriptor | undefined {
  return DYNAMIC_PLAYGROUND_PACKS.find((pack) => pack.id === plugin);
}

/** Validate every selected ID, deduplicate, and use catalog order. */
export function validateEnabledWidgets<Widget extends string>(
  allowed: readonly Widget[],
  value: unknown,
): Widget[] | undefined {
  if (
    !Array.isArray(value) ||
    value.some(
      (widget) =>
        typeof widget !== "string" ||
        !(allowed as readonly string[]).includes(widget),
    )
  ) {
    return undefined;
  }
  const enabled = new Set(value);
  return allowed.filter((widget) => enabled.has(widget));
}
