/**
 * Optional extra authenticated GitHub endpoints: pinned items (GraphQL)
 * and public events (REST). Probe stays capability-only. Missing scopes
 * or capability omit fields and MUST NOT invent `0`. Empty token
 * `fail_job`. Never REST `/languages`. Never unauthenticated.
 */

import { isMissingToken } from "@profile-bits/core";
import type { GithubRequestCache } from "./cache.js";
import { GithubGraphqlError, graphqlPost } from "./graphql.js";
import type { GithubPinnedItem, GithubPublicEvent } from "./payload.js";
import type { RateLimitLogger } from "./rate-limit.js";
import { type GithubRequestBudget, githubRequestBudget } from "./request.js";
import {
  cachedGithubGet,
  GITHUB_API_ORIGIN,
  GithubRestError,
  type GithubRestFetch,
} from "./rest.js";

export type GithubExtraDump = {
  pinnedItems?: readonly GithubPinnedItem[];
  publicEvents?: readonly GithubPublicEvent[];
};

export type GithubExtraFetchInput = {
  login: string;
  token: string | undefined | null;
  cache: GithubRequestCache;
  fetchImpl?: GithubRestFetch;
  logger?: RateLimitLogger;
  budget?: GithubRequestBudget;
  publicOnly?: boolean;
};

export const GITHUB_PUBLIC_EVENTS_PER_PAGE = 30;

function pinnedItemsQuery(publicOnly: boolean): string {
  return `query PinnedItems($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: [${publicOnly ? "REPOSITORY" : "REPOSITORY, GIST"}]) {
      nodes {
        __typename
        ... on Repository {
          name
          nameWithOwner
          description
          url
          stargazerCount
          forkCount
          isPrivate${publicOnly ? " visibility" : ""}
          primaryLanguage { name color }
        }
        ... on Gist {
          name
          description
          url
        }
      }
    }
  }
  rateLimit { cost remaining resetAt }
}`;
}

export const PINNED_ITEMS_QUERY = pinnedItemsQuery(false);
const PUBLIC_PINNED_ITEMS_QUERY = pinnedItemsQuery(true);

/**
 * Fetch pinned items + public events. Failures other than empty-token
 * `fail_job` omit that field. Probe identity is not the dump source.
 */
export async function fetchGithubExtraEndpoints(
  input: GithubExtraFetchInput,
): Promise<GithubExtraDump> {
  assertToken(input.token);
  const login = input.login.trim();
  if (login === "") {
    return {};
  }
  const request = { ...input, budget: input.budget ?? githubRequestBudget() };
  const [pinnedItems, publicEvents] = await Promise.all([
    fetchGithubPinnedItems(request),
    fetchGithubPublicEvents(request),
  ]);
  return {
    ...(pinnedItems === undefined ? {} : { pinnedItems }),
    ...(publicEvents === undefined ? {} : { publicEvents }),
  };
}

export async function fetchGithubPinnedItems(
  input: GithubExtraFetchInput,
): Promise<readonly GithubPinnedItem[] | undefined> {
  assertToken(input.token);
  const login = input.login.trim();
  if (login === "") {
    return undefined;
  }
  const token = input.token.trim();
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const body = await graphqlPost({
      cache: input.cache,
      token,
      fetchImpl,
      query: input.publicOnly ? PUBLIC_PINNED_ITEMS_QUERY : PINNED_ITEMS_QUERY,
      variables: { login },
      logger: input.logger,
      operation: "pinnedItems",
      budget: input.budget ?? githubRequestBudget(),
    });
    if (body === undefined) {
      return undefined;
    }
    return parseGithubPinnedItems(body, input.publicOnly);
  } catch (error) {
    rethrowFailJob(error);
    return undefined;
  }
}

export async function fetchGithubPublicEvents(
  input: GithubExtraFetchInput,
): Promise<readonly GithubPublicEvent[] | undefined> {
  assertToken(input.token);
  const login = input.login.trim();
  if (login === "") {
    return undefined;
  }
  const token = input.token.trim();
  const fetchImpl = input.fetchImpl ?? fetch;
  const url = publicEventsUrl(login);
  try {
    const body = await cachedGithubGet({
      cache: input.cache,
      url,
      params: { per_page: String(GITHUB_PUBLIC_EVENTS_PER_PAGE) },
      token,
      fetchImpl,
      budget: input.budget ?? githubRequestBudget(),
    });
    if (body === undefined) {
      return undefined;
    }
    return parseGithubPublicEvents(body);
  } catch (error) {
    rethrowFailJob(error);
    return undefined;
  }
}

export function parseGithubPinnedItems(
  body: unknown,
  publicOnly = false,
): readonly GithubPinnedItem[] | undefined {
  const data = asRecord(asRecord(body)?.data);
  const user = asRecord(data?.user);
  if (user == null) {
    return undefined;
  }
  const pinned = asRecord(user.pinnedItems);
  if (pinned == null || !Array.isArray(pinned.nodes)) {
    return undefined;
  }
  const items: GithubPinnedItem[] = [];
  for (const node of pinned.nodes) {
    if (publicOnly) {
      const record = asRecord(node);
      if (
        record?.__typename !== "Repository" ||
        record.visibility !== "PUBLIC" ||
        record.isPrivate !== false
      ) {
        continue;
      }
    }
    const item = parsePinnedNode(node);
    if (item != null) {
      items.push(item);
    }
  }
  return items;
}

export function parseGithubPublicEvents(
  value: unknown,
): readonly GithubPublicEvent[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const events: GithubPublicEvent[] = [];
  for (const entry of value) {
    const event = parsePublicEvent(entry);
    if (event != null) {
      events.push(event);
    }
  }
  return events;
}

function parsePinnedNode(value: unknown): GithubPinnedItem | null {
  const record = asRecord(value);
  if (record == null) {
    return null;
  }
  const typename = record.__typename;
  if (typename === "Gist") {
    const name = stringField(record.name);
    const url = stringField(record.url);
    if (name === "" && url === "") {
      return null;
    }
    return {
      kind: "gist",
      name,
      description: nullableString(record.description),
      url,
    };
  }
  if (typename === "Repository" || typeof record.nameWithOwner === "string") {
    const name = stringField(record.name);
    const nameWithOwner = stringField(record.nameWithOwner);
    const url = stringField(record.url);
    if (name === "" && nameWithOwner === "" && url === "") {
      return null;
    }
    const item: GithubPinnedItem = {
      kind: "repository",
      name,
      description: nullableString(record.description),
      url,
    };
    if (nameWithOwner !== "") {
      item.nameWithOwner = nameWithOwner;
    }
    if (typeof record.stargazerCount === "number") {
      item.stargazerCount = record.stargazerCount;
    }
    if (typeof record.forkCount === "number") {
      item.forkCount = record.forkCount;
    }
    if (typeof record.isPrivate === "boolean") {
      item.isPrivate = record.isPrivate;
    }
    const visibility = record.visibility;
    if (
      visibility === "PUBLIC" ||
      visibility === "PRIVATE" ||
      visibility === "INTERNAL"
    ) {
      item.visibility = visibility;
    }
    const language = parsePrimaryLanguage(record.primaryLanguage);
    if (language !== undefined) {
      item.primaryLanguage = language;
    }
    return item;
  }
  return null;
}

function parsePrimaryLanguage(
  value: unknown,
): GithubPinnedItem["primaryLanguage"] | undefined {
  const record = asRecord(value);
  if (record == null) {
    return undefined;
  }
  const name = stringField(record.name);
  if (name === "") {
    return undefined;
  }
  return {
    name,
    color: typeof record.color === "string" ? record.color : null,
  };
}

function parsePublicEvent(value: unknown): GithubPublicEvent | null {
  const record = asRecord(value);
  if (record == null) {
    return null;
  }
  if (typeof record.id !== "string" || record.id === "") {
    return null;
  }
  if (typeof record.type !== "string" || record.type === "") {
    return null;
  }
  const actor = asRecord(record.actor);
  const repo = asRecord(record.repo);
  return {
    id: record.id,
    type: record.type,
    actorLogin: actor == null ? "" : stringField(actor.login),
    repoName: repo == null ? "" : stringField(repo.name),
    public: record.public === true,
    createdAt: typeof record.created_at === "string" ? record.created_at : "",
  };
}

function assertToken(
  token: string | undefined | null,
): asserts token is string {
  if (isMissingToken(token)) {
    throw new GithubRestError(
      "fail_job",
      "github_token is missing; refusing unauthenticated GitHub extra endpoints",
    );
  }
}

function rethrowFailJob(error: unknown): void {
  if (error instanceof GithubRestError && error.outcome === "fail_job") {
    throw error;
  }
  if (error instanceof GithubGraphqlError && error.outcome === "fail_job") {
    throw error;
  }
}

function publicEventsUrl(login: string): string {
  return `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(login)}/events/public`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function stringField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}
