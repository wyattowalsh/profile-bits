"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { CodeRail } from "@/src/codegen/code-rail";
import { PLAYGROUND_PLUGIN } from "@/src/codegen/constants";
import { exportWorkflow } from "@/src/codegen/export-workflow";
import { PackEmitter, packEmitterState } from "@/src/codegen/pack-emitter";
import { exportWidgetReadme } from "@/src/codegen/readme-mode";
import { SourceDrop } from "@/src/codegen/source-drop";
import { CrossLink } from "@/src/preview/cross-link";
import { FixturePill } from "@/src/preview/fixture-pill";
import { GlobalBar, type GlobalBarValue } from "@/src/preview/global-bar";
import { parse, serialize } from "@/src/preview/permalink";
import { PreviewStage } from "@/src/preview/preview-stage";
import { SchemaForm, type SchemaFormValue } from "@/src/preview/schema-form";
import {
  defaultWidgetsForPlugin,
  isPreviewPluginId,
  isWidgetIdForPlugin,
  type PluginPreviewRequest,
  PREVIEW_PLUGIN_IDS,
  type PreviewOptions,
  type PreviewPluginId,
  type PreviewWidgetId,
  type WidgetPreviewRequest,
  widgetsForPlugin,
} from "@/src/preview/types";
import { isAutoPreviewScope, usePreview } from "@/src/preview/use-preview";

export { PLAYGROUND_PLUGIN };
export const GENERATE_BUTTON_LABEL = "Generate";

/** Route pack. Unknown / missing plugin segments fall back to github. */
export function pluginFromPathname(pathname: string): PreviewPluginId {
  const parts = pathname.split("/").filter(Boolean);
  const plugin = parts[1];
  if (
    parts[0] === "playground" &&
    plugin !== undefined &&
    isPreviewPluginId(plugin)
  ) {
    return plugin;
  }
  return PLAYGROUND_PLUGIN;
}

export function playgroundHref(
  plugin: PreviewPluginId,
  widget?: PreviewWidgetId,
): string {
  if (widget !== undefined && isWidgetIdForPlugin(plugin, widget)) {
    return `/playground/${plugin}/${widget}`;
  }
  return `/playground/${plugin}`;
}

const PLAYGROUND_SHELL_CSS = `
[data-slot="playground-shell"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  padding: 0.75rem 1rem 1.5rem;
}
[data-slot="playground-toolbar"] {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}
[data-slot="playground-toolbar"] h1 {
  margin: 0;
  margin-inline-end: auto;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
[data-slot="playground-columns"] {
  display: grid;
  grid-template-columns: minmax(16rem, 20rem) minmax(0, 1fr) minmax(16rem, 24rem);
  gap: 0.75rem;
  align-items: start;
}
[data-slot="playground-tuners"],
[data-slot="playground-stage"],
[data-slot="playground-emit"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  min-width: 0;
  border: 1px solid var(--color-fd-border);
  border-radius: 0.5rem;
  padding: 0.75rem;
  background: var(--color-fd-card);
}
[data-slot="playground-tuners"] > *,
[data-slot="playground-stage"] > *,
[data-slot="playground-emit"] > * {
  min-width: 0;
  max-width: 100%;
}
[data-slot="playground-emit"] pre {
  max-width: 100%;
  overflow-x: auto;
}
[data-slot="source-drop"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.25rem;
}
[data-slot="source-drop"] > input,
[data-slot="source-drop"] > textarea {
  min-width: 0;
  max-width: 100%;
}
[data-slot="playground-column-title"] {
  margin: 0;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-fd-muted-foreground);
}
[data-slot="plugin-selector"] select {
  border: 1px solid var(--color-fd-border);
  border-radius: 0.375rem;
  background: var(--color-fd-background);
  color: var(--color-fd-foreground);
  padding: 0.25rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.875rem;
}
[data-slot="widget-checkboxes"] {
  display: grid;
  gap: 0.375rem;
  margin: 0;
  border: 0;
  padding: 0;
}
[data-slot="widget-checkboxes"] label {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.8125rem;
}
[data-slot="preview-generate"] {
  justify-self: start;
  border: 1px solid var(--color-fd-border);
  border-radius: 0.375rem;
  background: var(--color-fd-background);
  color: var(--color-fd-foreground);
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25rem;
  cursor: pointer;
}
[data-slot="preview-generate"]:focus-visible {
  outline: 2px solid var(--color-fd-ring, currentColor);
  outline-offset: 2px;
}
[data-slot="playground-error"] {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-fd-destructive, var(--color-fd-foreground));
}
@media (max-width: 64rem) {
  [data-slot="playground-columns"] {
    grid-template-columns: minmax(0, 1fr);
  }
}
`;

export type PlaygroundShellProps = {
  children?: ReactNode;
  className?: string;
};

type PlaygroundRequest = PluginPreviewRequest | WidgetPreviewRequest;

export function widgetFromPathname(
  pathname: string,
): PreviewWidgetId | undefined {
  const parts = pathname.split("/").filter(Boolean);
  const plugin = parts[1];
  const widget = parts[2];
  if (
    parts[0] === "playground" &&
    plugin !== undefined &&
    isPreviewPluginId(plugin) &&
    widget !== undefined &&
    isWidgetIdForPlugin(plugin, widget)
  ) {
    return widget;
  }
  return undefined;
}

function withGlobalOptions(
  options: PreviewOptions,
  value: Pick<GlobalBarValue, "format" | "theme" | "output_pair">,
): PreviewOptions {
  return {
    ...options,
    format: value.format,
    theme: value.theme,
    output_pair: value.output_pair,
  };
}

export function requestFromLocation(
  search: URLSearchParams | string,
  pathname: string,
): PlaygroundRequest {
  const plugin = pluginFromPathname(pathname);
  const pathWidget = widgetFromPathname(pathname);
  const params = new URLSearchParams(search);
  params.set("plugin", plugin);
  params.set("scope", pathWidget ? "widget" : "plugin");
  if (pathWidget) {
    params.set("widget", pathWidget);
  } else {
    params.delete("widget");
  }
  const parsed = parse(params);
  const globals = {
    options: parsed.options,
    format: parsed.format,
    theme: parsed.theme,
    output_pair: parsed.output_pair,
    user: parsed.user,
  };

  if (pathWidget) {
    return {
      ...globals,
      scope: "widget",
      plugin,
      widget: pathWidget,
    };
  }

  const fromOptions = widgetsForPlugin(plugin).filter((id) =>
    Object.hasOwn(parsed.options, id),
  );
  const selected = parsed.scope === "plugin" ? parsed.enabled : undefined;
  return {
    ...globals,
    scope: "plugin",
    plugin,
    enabled:
      selected ??
      (fromOptions.length > 0 ? fromOptions : defaultWidgetsForPlugin(plugin)),
  };
}

function requestWithEnabled(
  request: PlaygroundRequest,
  enabled: readonly PreviewWidgetId[],
  plugin: PreviewPluginId,
): PluginPreviewRequest {
  return {
    scope: "plugin",
    plugin,
    enabled,
    options: request.options,
    format: request.format,
    theme: request.theme,
    output_pair: request.output_pair,
    user: request.user,
  };
}

function toggleWidget(
  enabled: readonly PreviewWidgetId[],
  widget: PreviewWidgetId,
  plugin: PreviewPluginId,
): PreviewWidgetId[] {
  const order = widgetsForPlugin(plugin);
  if (enabled.includes(widget)) {
    return order.filter((id) => id !== widget && enabled.includes(id));
  }
  return order.filter((id) => id === widget || enabled.includes(id));
}

function applyGlobalBarValue(
  request: PlaygroundRequest,
  value: GlobalBarValue,
): PlaygroundRequest {
  return {
    ...request,
    options: withGlobalOptions(request.options, value),
    format: value.format,
    theme: value.theme,
    output_pair: value.output_pair,
    user: value.user,
  };
}

/**
 * Client island for `/playground/*`.
 * Three columns: left tuners, center Takumi stage, right pack emit + copy rail.
 */
export function PlaygroundShell({ children, className }: PlaygroundShellProps) {
  const pathname = usePathname();
  const [, plugin, widget, extra] = pathname.split("/").filter(Boolean);
  if (
    extra !== undefined ||
    (plugin !== undefined &&
      (!isPreviewPluginId(plugin) ||
        (widget !== undefined && !isWidgetIdForPlugin(plugin, widget))))
  ) {
    return children;
  }
  return (
    <ActivePlaygroundShell pathname={pathname} className={className}>
      {children}
    </ActivePlaygroundShell>
  );
}

function ActivePlaygroundShell({
  children,
  className,
  pathname,
}: PlaygroundShellProps & { pathname: string }) {
  const search = useSearchParams().toString();
  const router = useRouter();
  const plugin = pluginFromPathname(pathname);
  const packWidgets = widgetsForPlugin(plugin);
  const request = useMemo(
    () => requestFromLocation(search, pathname),
    [search, pathname],
  );
  const preview = usePreview(request);
  const setRequest = preview.setRequest;
  const enabled = useMemo(
    () =>
      request.scope === "widget" ? [request.widget] : (request.enabled ?? []),
    [request],
  );
  const [animated, setAnimated] = useState(
    () => request.options.demo?.animate === true,
  );

  useEffect(() => {
    setRequest(request);
  }, [request, setRequest]);

  const permalinkQuery = serialize(request).toString();
  const crossHref = permalinkQuery ? `${pathname}?${permalinkQuery}` : pathname;
  const autoPreview = isAutoPreviewScope(request);

  const replaceSettings = useCallback(
    (next: PlaygroundRequest) => {
      window.history.replaceState(null, "", `${pathname}?${serialize(next)}`);
    },
    [pathname],
  );

  const emitState = useMemo(
    () => ({
      ...packEmitterState(request),
      plugin,
      enabled,
      animated,
    }),
    [animated, enabled, plugin, request],
  );
  const emitted = useMemo(() => exportWorkflow(emitState), [emitState]);
  const readmeMarkdown = useMemo(
    () => exportWidgetReadme(emitted.outputPlan, emitted.outputDir),
    [emitted],
  );

  const formValue: SchemaFormValue = {
    format: request.format,
    theme: request.theme,
    output_pair: request.output_pair,
    user: request.user,
    animated,
    options: request.options,
  };

  const handleSchemaChange = useCallback(
    (next: SchemaFormValue) => {
      if (next.animated !== undefined) {
        setAnimated(Boolean(next.animated));
      }
      replaceSettings({
        ...request,
        user: next.user ?? request.user,
        format: next.format ?? request.format,
        theme: next.theme ?? request.theme,
        output_pair: next.output_pair ?? request.output_pair,
        options: next.options ?? request.options,
      });
    },
    [replaceSettings, request],
  );

  const onWidgetsChange = useCallback(
    (widget: PreviewWidgetId) => {
      const next = requestWithEnabled(
        request,
        toggleWidget(enabled, widget, plugin),
        plugin,
      );
      const href = `${playgroundHref(plugin)}?${serialize(next)}`;
      if (request.scope === "widget") {
        router.push(href);
      } else {
        window.history.pushState(null, "", href);
      }
    },
    [enabled, plugin, request, router],
  );

  const onPluginChange = useCallback(
    (nextPlugin: string) => {
      if (isPreviewPluginId(nextPlugin)) {
        const nextPath = playgroundHref(nextPlugin);
        const next = requestFromLocation(serialize(request), nextPath);
        router.push(`${nextPath}?${serialize(next)}`);
      }
    },
    [request, router],
  );

  return (
    <>
      <style href="profile-bits-playground-shell" precedence="default">
        {PLAYGROUND_SHELL_CSS}
      </style>
      <div
        data-slot="playground-shell"
        data-plugin={plugin}
        className={cn(className)}
      >
        <header data-slot="playground-toolbar">
          <h1>Playground · {plugin}</h1>
          <CrossLink href={crossHref} />
        </header>
        <div data-slot="playground-columns">
          <aside data-slot="playground-tuners" aria-label="Tuners">
            <p data-slot="playground-column-title">Tuners</p>
            <Field data-slot="plugin-selector" data-plugin={plugin}>
              <FieldLabel htmlFor="playground-plugin">Plugin</FieldLabel>
              <select
                id="playground-plugin"
                name="plugin"
                value={plugin}
                aria-label="Plugin"
                onChange={(event) => onPluginChange(event.target.value)}
              >
                {PREVIEW_PLUGIN_IDS.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset data-slot="widget-checkboxes">
              <legend>Widgets</legend>
              {packWidgets.map((widget) => (
                <label key={widget} htmlFor={`playground-widget-${widget}`}>
                  <input
                    id={`playground-widget-${widget}`}
                    name="widgets"
                    type="checkbox"
                    value={widget}
                    checked={enabled.includes(widget)}
                    onChange={() => onWidgetsChange(widget)}
                  />
                  {widget}
                </label>
              ))}
            </fieldset>
            {plugin === "github" && enabled.includes("top-repos") ? (
              <label>
                Project selection{" "}
                <select
                  value={request.options["top-repos"]?.source ?? "stars"}
                  onChange={(event) => {
                    const source =
                      event.currentTarget.value === "pinned"
                        ? "pinned"
                        : "stars";
                    replaceSettings({
                      ...request,
                      options: { ...request.options, "top-repos": { source } },
                    });
                  }}
                >
                  <option value="stars">Most stars</option>
                  <option value="pinned">Pinned on GitHub</option>
                </select>
              </label>
            ) : null}
            <SourceDrop />
            <SchemaForm
              plugin={plugin}
              value={formValue}
              onChange={handleSchemaChange}
            />
            <GlobalBar
              value={{
                format: request.format,
                theme: request.theme,
                output_pair: request.output_pair,
                user: request.user,
              }}
              onChange={(value) => {
                replaceSettings(applyGlobalBarValue(request, value));
              }}
            />
            {autoPreview ? null : (
              <button
                type="button"
                data-slot="preview-generate"
                onClick={() => {
                  preview.generate();
                }}
              >
                {GENERATE_BUTTON_LABEL}
              </button>
            )}
          </aside>
          <section data-slot="playground-stage" aria-label="Preview">
            <p data-slot="playground-column-title">Stage</p>
            <FixturePill provenance={preview.provenance ?? "fixture"} />
            <PreviewStage
              files={preview.files}
              loading={preview.loading}
              output_pair={request.output_pair}
              format={request.format}
              motion={request.format === "webp"}
              reducedMotion={preview.reducedMotion}
            />
            {preview.error ? (
              <p data-slot="playground-error" role="alert">
                {preview.error.message}
              </p>
            ) : null}
            <div data-slot="playground-page">{children}</div>
          </section>
          <aside data-slot="playground-emit" aria-label="Emit">
            <p data-slot="playground-column-title">Emit</p>
            <PackEmitter state={emitState} />
            <CodeRail
              workflowYml={emitted.workflowYml}
              configYml={emitted.configYml}
              readmeMd={readmeMarkdown}
            />
          </aside>
        </div>
      </div>
    </>
  );
}
