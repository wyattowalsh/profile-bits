import type { Metadata } from "next";
import { GENERATE_PATH_PREFIX } from "@/src/preview/permalink";
import {
  PREVIEW_PLUGIN_IDS,
  PREVIEW_WIDGET_IDS,
  PREVIEW_WIDGETS_BY_PLUGIN,
  type PreviewPluginId,
  type PreviewWidgetId,
} from "@/src/preview/types";

/** Landing pack remains github (`PREVIEW_PLUGIN_IDS[0]`). */
export const CATALOG_PLUGIN_ID: PreviewPluginId = PREVIEW_PLUGIN_IDS[0];

/** First-party packs listed on `/generate/catalog`. */
export const CATALOG_PLUGIN_IDS = PREVIEW_PLUGIN_IDS;

/** Eight first-party widgets. Per-pack lists stay on `PREVIEW_WIDGETS_BY_PLUGIN`. */
export const CATALOG_WIDGET_IDS = PREVIEW_WIDGET_IDS;

export const CATALOG_HREF = `${GENERATE_PATH_PREFIX}/catalog`;
export const GITHUB_HREF = `${GENERATE_PATH_PREFIX}/github`;
export const WAKATIME_HREF = `${GENERATE_PATH_PREFIX}/wakatime`;
export const RSS_HREF = `${GENERATE_PATH_PREFIX}/rss`;
export const HTTP_HREF = `${GENERATE_PATH_PREFIX}/http`;
export const WIDGETS_HREF = `${GENERATE_PATH_PREFIX}/widgets`;
export const BITS_HREF = `${GENERATE_PATH_PREFIX}/bits`;
export const SHOWCASE_HREF = `${GENERATE_PATH_PREFIX}/showcase`;

export const CATALOG_INDEX_HREFS = [
  GITHUB_HREF,
  WAKATIME_HREF,
  RSS_HREF,
  HTTP_HREF,
  WIDGETS_HREF,
  BITS_HREF,
] as const;

export type CatalogEntryKind = "plugin" | "widget";

export type CatalogEntry = {
  id: PreviewPluginId | PreviewWidgetId;
  kind: CatalogEntryKind;
  href: string;
  label: string;
};

export function packHref(plugin: PreviewPluginId): string {
  return `${GENERATE_PATH_PREFIX}/${plugin}`;
}

export function catalogWidgetHref(
  plugin: PreviewPluginId,
  widget: PreviewWidgetId,
): string {
  return `${GENERATE_PATH_PREFIX}/${plugin}/${widget}`;
}

/** Four packs plus eight widgets. Widget hrefs stay on their pack, not github. */
export function catalogEntries(): CatalogEntry[] {
  return [
    ...CATALOG_PLUGIN_IDS.map(
      (plugin): CatalogEntry => ({
        id: plugin,
        kind: "plugin",
        href: packHref(plugin),
        label: `${plugin} pack`,
      }),
    ),
    ...CATALOG_PLUGIN_IDS.flatMap((plugin) =>
      PREVIEW_WIDGETS_BY_PLUGIN[plugin].map(
        (widget): CatalogEntry => ({
          id: widget,
          kind: "widget",
          href: catalogWidgetHref(plugin, widget),
          label: widget,
        }),
      ),
    ),
  ];
}

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "First-party visual catalog: github, wakatime, rss, and http packs plus widgets demo, stats, languages, repo, coding, feed, json, and chips.",
};

const CATALOG_CSS = `
[data-slot="generate-catalog"] {
  display: grid;
  gap: 0.75rem;
}
[data-slot="generate-catalog-heading"] {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.3;
}
[data-slot="generate-catalog-lede"] {
  margin: 0;
  color: var(--color-fd-muted-foreground);
  font-size: 0.875rem;
}
[data-slot="generate-catalog-indexes"],
[data-slot="generate-catalog-list"] {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
[data-slot="generate-catalog-index"],
[data-slot="generate-catalog-link"] {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--color-fd-border);
  border-radius: 999px;
  background: var(--color-fd-muted);
  color: var(--color-fd-foreground);
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  text-decoration: none;
}
[data-slot="generate-catalog-index"]:hover,
[data-slot="generate-catalog-index"]:focus-visible,
[data-slot="generate-catalog-link"]:hover,
[data-slot="generate-catalog-link"]:focus-visible {
  background: var(--color-fd-accent);
  color: var(--color-fd-accent-foreground);
}
[data-slot="generate-catalog-index"]:focus-visible,
[data-slot="generate-catalog-link"]:focus-visible {
  outline: 2px solid var(--color-fd-ring, currentColor);
  outline-offset: 2px;
}
`;

const INDEX_LABELS: Record<(typeof CATALOG_INDEX_HREFS)[number], string> = {
  [GITHUB_HREF]: "github",
  [WAKATIME_HREF]: "wakatime",
  [RSS_HREF]: "rss",
  [HTTP_HREF]: "http",
  [WIDGETS_HREF]: "widgets",
  [BITS_HREF]: "bits",
};

/** `/generate/catalog` — first-party visual gallery for all four packs. */
export default function GenerateCatalogPage() {
  const entries = catalogEntries();

  return (
    <nav
      data-slot="generate-catalog"
      data-plugins={CATALOG_PLUGIN_IDS.join(" ")}
      data-href={CATALOG_HREF}
      aria-labelledby="generate-catalog-heading"
    >
      <style href="profile-bits-generate-catalog" precedence="default">
        {CATALOG_CSS}
      </style>
      <h2 data-slot="generate-catalog-heading" id="generate-catalog-heading">
        Catalog
      </h2>
      <p data-slot="generate-catalog-lede">
        First-party visual gallery for packs{" "}
        {CATALOG_PLUGIN_IDS.map((id) => (
          <code key={id}>{id}</code>
        ))}{" "}
        (
        {CATALOG_WIDGET_IDS.map((id) => (
          <code key={id}>{id}</code>
        ))}
        ), not a plugin marketplace. Card size is 480×160.
      </p>
      <a data-slot="generate-catalog-index" href={SHOWCASE_HREF}>
        Profile card showcase
      </a>
      <ul data-slot="generate-catalog-indexes">
        {CATALOG_INDEX_HREFS.map((href) => (
          <li key={href}>
            <a data-slot="generate-catalog-index" href={href}>
              {INDEX_LABELS[href]}
            </a>
          </li>
        ))}
      </ul>
      <ul data-slot="generate-catalog-list">
        {entries.map((entry) => (
          <li
            key={`${entry.kind}-${entry.id}`}
            data-kind={entry.kind}
            data-id={entry.id}
          >
            <a data-slot="generate-catalog-link" href={entry.href}>
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
