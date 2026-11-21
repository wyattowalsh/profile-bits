import type {
  ContributionsOptions,
  DemoOptions,
  LanguagesOptions,
  RepoOptions,
  StatsOptions,
  TopReposOptions,
} from "@profile-bits/core";
import type {
  GithubClient,
  GithubPayloadInput,
} from "@profile-bits/integrations";
import { type FromJsxResult, renderCard } from "@profile-bits/renderer";
import { buildContributionsCard } from "../../plugins/src/github/widgets/contributions/render.js";
import {
  buildDemoCard,
  demoTextFromPayload,
} from "../../plugins/src/github/widgets/demo/render.js";
import { buildLanguagesCard } from "../../plugins/src/github/widgets/languages/render.js";
import { buildRepoCard } from "../../plugins/src/github/widgets/repo/render.js";
import { buildStatsCard } from "../../plugins/src/github/widgets/stats/render.js";
import { buildTopReposCard } from "../../plugins/src/github/widgets/top-repos/render.js";
import type {
  RenderWidget,
  WidgetRenderRequest,
  WidgetRenderResult,
} from "./engine.ts";
import { mapRenderError } from "./map-render-error.ts";
import { logWorkflowWarning } from "./workflow-log.ts";

export class UnhandledGithubWidgetError extends Error {
  override readonly name = "UnhandledGithubWidgetError";

  constructor(id: string) {
    super(`github render adapter does not handle widget ${id}`);
  }
}

export function createGithubRenderWidget(input: {
  client: GithubClient;
}): RenderWidget {
  const { client } = input;
  return async (request) => renderGithubWidget(client, request);
}

async function renderGithubWidget(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  switch (request.id) {
    case "demo":
      return renderGithubDemo(request);
    case "stats":
      return renderStats(client, request);
    case "languages":
      // Never REST /languages; GraphQL `nodes(ids:)` batches of 100.
      return renderLanguages(client, request);
    case "repo":
      return renderRepo(client, request);
    case "top-repos":
      return renderTopRepos(client, request);
    case "contributions":
      return renderContributions(client, request);
    default:
      throw new UnhandledGithubWidgetError(request.id);
  }
}

export function renderGithubDemo(
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = demoOptions(request);
  return renderWidgetCard(
    request,
    { filename: "demo", animate: options.animate },
    (animate) =>
      buildDemoCard({
        ...demoTextFromPayload(undefined, options),
        theme: request.theme,
        animate,
      }),
  );
}

function renderStats(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = statsOptions(request);
  return renderWidgetCard(request, options, async () =>
    buildStatsCard({
      payload: await client.loadPayload(payloadInput(request, options)),
      options,
      theme: request.theme,
      canContributions: request.capabilities.canContributions,
    }),
  );
}

function renderLanguages(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = languagesOptions(request);
  return renderWidgetCard(request, options, async () =>
    buildLanguagesCard({
      payload: await client.loadPayload(payloadInput(request, options)),
      options,
      theme: request.theme,
    }),
  );
}

function renderRepo(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = repoOptions(request);
  return renderWidgetCard(request, options, async () =>
    buildRepoCard({
      payload: await client.loadPayload(
        payloadInput(request, { repo: options.repo }),
      ),
      options,
      theme: request.theme,
    }),
  );
}

function renderTopRepos(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = topReposOptions(request);
  return renderWidgetCard(request, options, async () =>
    buildTopReposCard({
      payload: await client.loadPayload(payloadInput(request)),
      options,
      theme: request.theme,
    }),
  );
}

function renderContributions(
  client: GithubClient,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = contributionsOptions(request);
  return renderWidgetCard(request, options, async () =>
    buildContributionsCard({
      payload: await client.loadPayload(payloadInput(request)),
      options,
      theme: request.theme,
    }),
  );
}

async function renderWidgetCard(
  request: WidgetRenderRequest,
  options: { filename: string; animate: boolean },
  build: (animate: boolean) => Promise<FromJsxResult>,
): Promise<WidgetRenderResult> {
  const format = request.config.format;
  const animated =
    request.inputs.animated ?? (request.config.animated || options.animate);
  try {
    const { node, stylesheets } = await build(
      animated && (format === "gif" || format === "apng" || format === "webp"),
    );
    const { contents, extension } = await renderCard(node, format, {
      animated,
      stylesheets,
    });
    return {
      id: request.id,
      outcome: "render",
      files: [{ path: `${options.filename}.${extension}`, contents }],
    };
  } catch (error: unknown) {
    const mapped = mapRenderError(error);
    logWorkflowWarning({
      message: `github ${request.id} fail_widget`,
      group: `github ${request.id}`,
    });
    return { id: request.id, ...mapped };
  }
}

function payloadInput(
  request: WidgetRenderRequest,
  options: {
    include_private?: boolean;
    include_forks?: boolean;
    include_archived?: boolean;
    repo?: string;
  } = {},
): GithubPayloadInput {
  return {
    user: request.inputs.user ?? "",
    widget: request.id,
    includePrivate: options.include_private ?? false,
    includeForks: options.include_forks ?? false,
    includeArchived: options.include_archived ?? false,
    ...(options.repo === undefined ? {} : { repo: options.repo }),
  };
}

function demoOptions(request: WidgetRenderRequest): DemoOptions {
  const options = request.options;
  if (!("text" in options) || "filename" in options) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options;
}

function statsOptions(request: WidgetRenderRequest): StatsOptions {
  const options = request.options;
  if (!("hide_rank" in options)) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options;
}

function languagesOptions(request: WidgetRenderRequest): LanguagesOptions {
  const options = request.options;
  if (!("min_pct" in options)) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options;
}

function topReposOptions(request: WidgetRenderRequest): TopReposOptions {
  const options = request.options;
  if (
    request.id !== "top-repos" ||
    !("limit" in options) ||
    "min_pct" in options ||
    "range" in options
  ) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options as TopReposOptions;
}

function contributionsOptions(
  request: WidgetRenderRequest,
): ContributionsOptions {
  const options = request.options;
  if (
    request.id !== "contributions" ||
    !("filename" in options) ||
    "limit" in options ||
    "hide_rank" in options
  ) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options as ContributionsOptions;
}

function repoOptions(request: WidgetRenderRequest): RepoOptions {
  const options = request.options;
  if (!("repo" in options) || "hide_rank" in options) {
    throw new UnhandledGithubWidgetError(request.id);
  }
  return options as RepoOptions;
}
