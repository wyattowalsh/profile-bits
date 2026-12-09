/**
 * Public PyPI JSON plus pypistats recent downloads. Auth none.
 * GET https://pypistats.org/api/packages/{project}/recent
 * GET https://pypi.org/pypi/{project}/json
 * https only, redirect: "error", 10s abort, 1 MiB cap. No Authorization.
 * 401 / 403 / 404 / 429 and an empty identity are fail_widget.
 */
import {
  PYPI_JSON_ORIGIN,
  PYPI_JSON_URL,
  PYPI_MAX_BYTES,
  PYPI_RECENT_ORIGIN,
  PYPI_RECENT_URL,
  PYPI_REDIRECT,
  PYPI_TIMEOUT_MS,
} from "../../../core/src/catalog/pypi.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  BodyLimitError,
  readBoundedBytes,
  readBoundedPrefix,
} from "../transport.js";
import { pypiAuthorizationHeader } from "./auth.js";
import {
  type PypiDump,
  parsePypiDump,
  parsePypiProject,
  parsePypiRecent,
} from "./payload.js";
import { normalizePypiProject } from "./project.js";
import { projectInfoPrefixReader } from "./project-info.js";

export const PYPI_USER_AGENT = "profile-bits";

export class PypiClientError extends Error {
  override readonly name = "PypiClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type PypiFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CreatePypiClientInput = {
  fetch?: PypiFetch;
};

export type PypiClient = {
  fetchDump: (projectName: string, signal?: AbortSignal) => Promise<PypiDump>;
  fetchRecent: (
    projectName: string,
    signal?: AbortSignal,
  ) => Promise<Pick<PypiDump, "package" | "recent">>;
  fetchProject: (
    projectName: string,
    signal?: AbortSignal,
  ) => Promise<Pick<PypiDump, "package" | "project">>;
};

const clients = new WeakMap<object, PypiClient>();

export function getSharedPypiClient(
  run: object,
  input: CreatePypiClientInput = {},
): PypiClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = createPypiClient(input);
  clients.set(run, created);
  return created;
}

export function pypiRecentUrl(project: string): string {
  return `${PYPI_RECENT_URL}${encodeURIComponent(project)}/recent`;
}

export function pypiProjectJsonUrl(project: string): string {
  return `${PYPI_JSON_URL}${encodeURIComponent(project)}/json`;
}

export function assertPinnedPypiUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new PypiClientError("pypi invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new PypiClientError("pypi https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new PypiClientError("pypi url userinfo — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new PypiClientError("pypi pinned url — fail_widget");
  }
  if (parsed.origin === PYPI_RECENT_ORIGIN) {
    if (!/^\/api\/packages\/[^/]+\/recent$/.test(parsed.pathname)) {
      throw new PypiClientError("pypi pinned path — fail_widget");
    }
    return parsed;
  }
  if (parsed.origin === PYPI_JSON_ORIGIN) {
    if (!/^\/pypi\/[^/]+\/json$/.test(parsed.pathname)) {
      throw new PypiClientError("pypi pinned path — fail_widget");
    }
    return parsed;
  }
  throw new PypiClientError("pypi pinned host — fail_widget");
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyPypiHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

function requirePypiProjectName(value: string): string {
  if (value.trim() === "") {
    throw new PypiClientError("pypi missing package — fail_widget");
  }
  const name = normalizePypiProject(value);
  if (name === undefined) {
    throw new PypiClientError("pypi invalid package — fail_widget");
  }
  return name;
}

export function createPypiClient(
  input: CreatePypiClientInput = {},
): PypiClient {
  const fetchImpl = input.fetch ?? globalThis.fetch;
  const cache = new RequestCache();
  const projectInfoCache = new RequestCache();

  async function getJson(
    url: string,
    signal?: AbortSignal,
    projection?: "info",
  ): Promise<Record<string, unknown>> {
    signal?.throwIfAborted();
    const parsed = assertPinnedPypiUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": PYPI_USER_AGENT,
      },
    };
    const selectedCache = projection === "info" ? projectInfoCache : cache;
    return selectedCache.get(parts, () =>
      sendJson(fetchImpl, parsed.href, signal, projection),
    );
  }

  return {
    async fetchRecent(projectName, signal) {
      const name = requirePypiProjectName(projectName);
      const recent = parsePypiRecent(
        await getJson(pypiRecentUrl(name), signal),
      );
      if (recent === null) {
        throw new PypiClientError("pypi invalid downloads — fail_widget");
      }
      return { package: name, recent };
    },
    async fetchProject(projectName, signal) {
      const name = requirePypiProjectName(projectName);
      const project = parsePypiProject(
        await getJson(pypiProjectJsonUrl(name), signal, "info"),
      );
      if (project === null) {
        throw new PypiClientError(
          "pypi invalid project metadata — fail_widget",
        );
      }
      return { package: name, project };
    },
    async fetchDump(projectName, signal) {
      const name = requirePypiProjectName(projectName);
      const [recent, project] = await Promise.all([
        getJson(pypiRecentUrl(name), signal),
        getJson(pypiProjectJsonUrl(name), signal),
      ]);
      const dump = parsePypiDump({ packageName: name, recent, project });
      if (dump == null) {
        throw new PypiClientError("pypi invalid dump — fail_widget");
      }
      return dump;
    },
  };
}

async function sendJson(
  fetchImpl: PypiFetch,
  url: string,
  parentSignal?: AbortSignal,
  projection?: "info",
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": PYPI_USER_AGENT,
    ...pypiAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new PypiClientError("pypi must not send Authorization — fail_widget");
  }
  const timeout = AbortSignal.timeout(PYPI_TIMEOUT_MS);
  const signal =
    parentSignal === undefined
      ? timeout
      : AbortSignal.any([parentSignal, timeout]);
  let response: Response;
  try {
    signal.throwIfAborted();
    response = await fetchImpl(url, {
      method: "GET",
      redirect: PYPI_REDIRECT,
      cache: "no-store",
      headers,
      signal,
    });
  } catch (cause: unknown) {
    parentSignal?.throwIfAborted();
    if (cause instanceof PypiClientError) {
      throw cause;
    }
    if (isRedirectFetchError(cause)) {
      throw new PypiClientError("pypi redirect — fail_widget", undefined, {
        cause,
      });
    }
    if (isTimeoutError(cause)) {
      throw new PypiClientError("pypi timeout — fail_widget", undefined, {
        cause,
      });
    }
    throw new PypiClientError("pypi request failed — fail_widget", undefined, {
      cause,
    });
  }
  const outcome = classifyPypiHttp(response.status);
  if (outcome !== "render") {
    await response.body?.cancel();
    throw new PypiClientError(
      `pypi HTTP ${response.status} — fail_widget`,
      response.status,
    );
  }
  let parsed: unknown;
  try {
    if (projection === "info") {
      parsed = await readBoundedPrefix(
        response,
        PYPI_MAX_BYTES,
        projectInfoPrefixReader(),
        signal,
      );
    } else {
      const bytes = await readBoundedBytes(response, PYPI_MAX_BYTES, signal);
      parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    }
  } catch (cause: unknown) {
    parentSignal?.throwIfAborted();
    if (cause instanceof BodyLimitError) {
      throw new PypiClientError(
        "pypi body exceeds 1 MiB — fail_widget",
        response.status,
        { cause },
      );
    }
    throw new PypiClientError(
      "pypi invalid json — fail_widget",
      response.status,
      { cause },
    );
  }
  if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new PypiClientError(
      "pypi json object required — fail_widget",
      response.status,
    );
  }
  return parsed as Record<string, unknown>;
}

function isRedirectFetchError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const cause =
    "cause" in error ? String((error as { cause?: unknown }).cause) : "";
  const haystack = `${error.message} ${cause}`.toLowerCase();
  return haystack.includes("redirect");
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const name = error.name.toLowerCase();
  const message = error.message.toLowerCase();
  return (
    name === "timeouterror" ||
    name === "aborterror" ||
    message.includes("timeout") ||
    message.includes("aborted")
  );
}
