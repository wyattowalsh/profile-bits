import { type HttpLookup, resolveValidatedAddresses } from "./http/ssrf.js";
import { pinnedHttpsGet } from "./pinned-https.js";
import { waitWithSignal } from "./transport.js";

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
  const addresses = await waitWithSignal(
    () => resolveValidatedAddresses(url, lookup),
    signal,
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
