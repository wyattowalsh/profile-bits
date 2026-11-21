/**
 * Public npm downloads + registry. Auth none. Identity is the package name.
 * GET https://api.npmjs.org/downloads/range/last-month/{package}
 * GET https://registry.npmjs.org/{package}
 * Timeout 10s, body cap 1 MiB, redirect error.
 * HTTP 401, 403, 404, and 429 are fail_widget.
 */
import { RequestCache, type RestCacheParts } from "../cache.js";
import { npmAuthorizationHeader, npmRequiresAuthorization } from "./auth.js";
import { type NpmDump, parseNpmDump } from "./payload.js";

export const NPM_TIMEOUT_MS = 10_000;
export const NPM_MAX_BYTES = 1_048_576;
export const NPM_DOWNLOADS_HOST = "api.npmjs.org";
export const NPM_REGISTRY_HOST = "registry.npmjs.org";
export const NPM_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

const NPM_PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

const NPM_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  Accept: "application/json",
  ...npmAuthorizationHeader(),
};

export class NpmClientError extends Error {
  override readonly name = "NpmClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type NpmFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CreateNpmClientInput = {
  fetch?: NpmFetch;
};

export function classifyNpmHttp(status: number): "fail_widget" | "render" {
  if (status === 200) {
    return "render";
  }
  return "fail_widget";
}

export function normalizeNpmPackageName(value: string): string | undefined {
  const name = value.trim();
  if (name.length < 1 || name.length > 214) {
    return undefined;
  }
  if (!NPM_PACKAGE_NAME.test(name)) {
    return undefined;
  }
  return name;
}

export function npmDownloadsUrl(packageName: string): string {
  const encoded = packageName
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `https://${NPM_DOWNLOADS_HOST}/downloads/range/last-month/${encoded}`;
}

export function npmRegistryUrl(packageName: string): string {
  const url = new URL(`https://${NPM_REGISTRY_HOST}/`);
  url.pathname = `/${encodeURIComponent(packageName)}`;
  return url.href;
}

export function assertPinnedNpmUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new NpmClientError("npm invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new NpmClientError("npm https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new NpmClientError("npm url userinfo — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new NpmClientError("npm url query — fail_widget");
  }
  if (parsed.hostname === NPM_DOWNLOADS_HOST) {
    const prefix = "/downloads/range/last-month/";
    if (!parsed.pathname.startsWith(prefix) || parsed.pathname === prefix) {
      throw new NpmClientError("npm pinned path — fail_widget");
    }
    return parsed;
  }
  if (parsed.hostname === NPM_REGISTRY_HOST) {
    if (parsed.pathname === "/" || parsed.pathname.includes("..")) {
      throw new NpmClientError("npm pinned path — fail_widget");
    }
    return parsed;
  }
  throw new NpmClientError("npm pinned host — fail_widget");
}

export function createNpmClient(input: CreateNpmClientInput = {}) {
  const fetchImpl = input.fetch ?? fetch;
  const cache = new RequestCache();

  if (npmRequiresAuthorization() || "Authorization" in NPM_REQUEST_HEADERS) {
    throw new NpmClientError("npm must not send Authorization");
  }

  function requestJson(url: string): Promise<Record<string, unknown>> {
    const parsed = assertPinnedNpmUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: NPM_REQUEST_HEADERS,
    };
    return cache.get(parts, () => sendJson(parsed.href));
  }

  async function sendJson(url: string): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        redirect: "error",
        headers: NPM_REQUEST_HEADERS,
        signal: AbortSignal.timeout(NPM_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw new NpmClientError("npm request failed — fail_widget", undefined, {
        cause,
      });
    }
    if (classifyNpmHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new NpmClientError(
        `npm HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new NpmClientError("npm invalid json — fail_widget", 200, {
        cause,
      });
    }
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new NpmClientError("npm json object required — fail_widget", 200);
    }
    return parsed as Record<string, unknown>;
  }

  return {
    async fetchDump(packageName: string): Promise<NpmDump> {
      const trimmed = packageName.trim();
      if (trimmed === "") {
        throw new NpmClientError("npm missing package — fail_widget");
      }
      const name = normalizeNpmPackageName(trimmed);
      if (name === undefined) {
        throw new NpmClientError("npm invalid package — fail_widget");
      }
      const [downloads, registry] = await Promise.all([
        requestJson(npmDownloadsUrl(name)),
        requestJson(npmRegistryUrl(name)),
      ]);
      const dump = parseNpmDump({ packageName: name, downloads, registry });
      if (dump == null) {
        throw new NpmClientError("npm invalid dump — fail_widget");
      }
      return dump;
    },
  };
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (
    declared != null &&
    Number.isFinite(Number(declared)) &&
    Number(declared) > NPM_MAX_BYTES
  ) {
    await response.body?.cancel();
    throw new NpmClientError(
      "npm body too large — fail_widget",
      response.status,
    );
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > NPM_MAX_BYTES) {
    throw new NpmClientError(
      "npm body too large — fail_widget",
      response.status,
    );
  }
  return new TextDecoder().decode(bytes);
}
