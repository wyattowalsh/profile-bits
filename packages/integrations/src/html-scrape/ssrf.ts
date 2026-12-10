/**
 * HTTPS GET for HTML scrape. SSRF policy is reused from http (ssrfcheck +
 * ipaddr unicast + metadata hosts) and rss (GitHub-owned hosts, DNS pin,
 * manual redirects, 1 MiB). Transport Accept is text/html, not the rss XML
 * Accept header.
 */

import {
  assertSafeHttpUrl,
  HTTP_MAX_BYTES,
  HTTP_MAX_REDIRECTS,
  type HttpLookup,
  HttpSsrfError,
} from "../http/ssrf.js";
import {
  RSS_TIMEOUT_MS,
  type RssFetch,
  type RssFetchInit,
  type RssFetchResponse,
  RssSsrfError,
  ssrfGet as rssSsrfGet,
} from "../rss/ssrf.js";

export const HTML_MAX_BYTES = HTTP_MAX_BYTES;
export const HTML_MAX_REDIRECTS = HTTP_MAX_REDIRECTS;
export const HTML_TIMEOUT_MS = RSS_TIMEOUT_MS;
export const HTML_USER_AGENT = "profile-bits-html/0";
export const HTML_ACCEPT = "text/html, application/xhtml+xml;q=0.9, */*;q=0.1";

const HTML_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  Accept: HTML_ACCEPT,
  "User-Agent": HTML_USER_AGENT,
};

export class HtmlScrapeSsrfError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "HtmlScrapeSsrfError";
  }
}

export type HtmlLookupAddress = {
  address: string;
  family: number;
};

export type HtmlLookup = HttpLookup;

export type HtmlFetchInit = RssFetchInit;
export type HtmlFetchResponse = RssFetchResponse;
export type HtmlFetch = RssFetch;

export type SsrfDeps = {
  fetch?: HtmlFetch;
  lookup?: HtmlLookup;
  signal?: AbortSignal;
};

export type SsrfGetResult = {
  status: number;
  headers: HtmlFetchResponse["headers"];
  body: string;
  url: string;
};

export async function ssrfGet(
  urlString: string,
  deps: SsrfDeps = {},
): Promise<SsrfGetResult> {
  try {
    return await rssSsrfGet(urlString, {
      lookup: deps.lookup,
      fetch: deps.fetch,
      signal: deps.signal,
      headers: { ...HTML_REQUEST_HEADERS },
      assertUrl: (url) => {
        assertSafeHttpUrl(url.href);
      },
      readBody: (status) =>
        (status >= 200 && status < 300) || status === 401 || status === 403,
    });
  } catch (error: unknown) {
    deps.signal?.throwIfAborted();
    throw wrapSsrf(error);
  }
}

function wrapSsrf(error: unknown): HtmlScrapeSsrfError {
  if (error instanceof HtmlScrapeSsrfError) {
    return error;
  }
  if (error instanceof HttpSsrfError || error instanceof RssSsrfError) {
    return new HtmlScrapeSsrfError(error.message, { cause: error });
  }
  if (error instanceof Error) {
    return new HtmlScrapeSsrfError(error.message, { cause: error });
  }
  return new HtmlScrapeSsrfError("ssrf-unsafe url");
}
