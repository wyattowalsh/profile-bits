import { type HttpLookup, resolveValidatedAddresses } from "./http/ssrf.js";
import { pinnedHttpsGet } from "./pinned-https.js";

type FetchPort = (input: string, init: RequestInit) => Promise<Response>;

/** Validate and bind a single authenticated or public HTTPS hop. */
export async function validatedHttpsGet(input: {
  url: URL;
  lookup: HttpLookup;
  signal: AbortSignal;
  headers: Record<string, string>;
  redirect?: "manual";
  fetch?: FetchPort;
  get?: typeof pinnedHttpsGet;
}) {
  const { url, lookup, signal, headers } = input;
  signal.throwIfAborted();
  const addresses = await abortable(
    signal,
    resolveValidatedAddresses(url, lookup),
  );
  signal.throwIfAborted();
  if (input.fetch !== undefined) {
    return input.fetch(url.href, {
      method: "GET",
      headers,
      redirect: input.redirect ?? "manual",
      cache: "no-store",
      signal,
    });
  }
  return (input.get ?? pinnedHttpsGet)(url, addresses, signal, headers);
}

async function abortable<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  let abort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
    }
  });
  try {
    return await Promise.race([work, aborted]);
  } finally {
    if (abort !== undefined) {
      signal.removeEventListener("abort", abort);
    }
  }
}
