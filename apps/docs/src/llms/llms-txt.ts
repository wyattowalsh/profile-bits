import {
  ACTION_CONFIG_PATH_DEFAULT,
  PluginsConfigSchema,
  THIN_ACTION_INPUT_NAMES,
} from "@profile-bits/core";

/** URL served by the schema-derived Next.js route. */
export const LLMS_TXT_URL = "/llms.txt";

type ZodUnwrappable = {
  shape?: Record<string, unknown>;
  unwrap?: () => unknown;
};

function zodObjectShape(schema: unknown): Record<string, unknown> {
  if (schema === null || typeof schema !== "object") {
    return {};
  }

  const candidate = schema as ZodUnwrappable;
  if (typeof candidate.unwrap === "function") {
    return zodObjectShape(candidate.unwrap());
  }
  if (candidate.shape !== undefined && typeof candidate.shape === "object") {
    return candidate.shape;
  }
  return {};
}

export type PluginWidgetEntry = {
  plugin: string;
  widgets: string[];
};

export function pluginWidgetEntriesFromSchemas(): PluginWidgetEntry[] {
  return Object.entries(zodObjectShape(PluginsConfigSchema)).map(
    ([plugin, pluginSchema]) => {
      const widgetsSchema = zodObjectShape(pluginSchema).widgets;
      return {
        plugin,
        widgets: Object.keys(zodObjectShape(widgetsSchema)),
      };
    },
  );
}

export function pluginIdsFromSchemas(): string[] {
  return pluginWidgetEntriesFromSchemas().map((entry) => entry.plugin);
}

export function githubWidgetIdsFromSchemas(): string[] {
  return (
    pluginWidgetEntriesFromSchemas().find((entry) => entry.plugin === "github")
      ?.widgets ?? []
  );
}

/**
 * Stub llms.txt: widget ids from plugin/widget option schemas, yaml SSOT,
 * thin Action, no flattened inputs. Distinguishes Action delivery, local
 * CLI, playground, catalog, gist, and first-party customization. Names
 * named catalog theme vs custom yaml object and the generate picker. Not
 * a dump of widget option fields or catalog flavor ids.
 */
export function renderLlmsTxt(): string {
  const entries = pluginWidgetEntriesFromSchemas();
  const inputNames = THIN_ACTION_INPUT_NAMES.map((name) => `\`${name}\``).join(
    ", ",
  );
  const pluginSections = entries
    .map((entry) => {
      const widgetList = entry.widgets.map((id) => `- \`${id}\``).join("\n");
      return `### \`${entry.plugin}\`\n\n${widgetList}`;
    })
    .join("\n\n");

  return `# profile-bits

> GitHub profile widget generator. A plugin is a pack of widgets plus declared integrations.

README delivery is the Action (commit widget files). The local CLI (\`just render\` / \`profile-bits render\`) runs the same engine. The playground previews card layouts and exports workflow YAML, config YAML, and Markdown. \`/generate/catalog\` is a first-party visual gallery. Gist is an optional \`output_action\` for SVG. Configure first-party widgets in repository YAML.

## Widgets

The configured packs and their widget IDs come from the Action schema. Live provider access depends on the pack's credential and account requirements.

${pluginSections}

## Configuration

Committed \`${ACTION_CONFIG_PATH_DEFAULT}\` is the config SSOT (\`additionalProperties: false\`). Widget options live in yaml and may change without a Marketplace input bump.

Root \`action.yml\` has a thin set of inputs. ${inputNames}.

## Theme

Yaml \`theme\` is a named catalog id or a custom object \`theme: { custom: { bg, card, text, muted, accent, border, pair? } }\`. Default is the named id \`dark\`. Flavor hex lives in the host catalog (\`@profile-bits/themes\`); this stub does not list catalog ids. Thin Action \`theme\` is a named-id override only (\`theme: custom\` as an Action input fails). Custom mixes belong in yaml.

\`/generate\` shares a family-grouped picker and customize mixer with playground GlobalBar. Named permalinks use \`theme=<id>\`; custom permalinks use \`theme=custom\` plus color refs. Generate yaml export emits the named id or the \`theme.custom\` object.

Docs \`POST /api/preview\` serves layout and time-axis previews for the same-origin docs UI. GitHub previews use fixtures by default. When a server App token is configured, live GitHub previews use public-only data. Requests accept a named theme or a custom theme object.

## Docs

- [Docs](/docs): github pack usage
- [Playground](/playground): codegen (layout preview + YAML/markdown)
- [Generate](/generate): visual catalog, theme picker, export, and share
- [Catalog](/generate/catalog): first-party visual gallery, not a plugin marketplace
`;
}
