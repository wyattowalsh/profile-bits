import { promises as dnsPromises } from "node:dns";
import type { HttpLookup } from "./http/ssrf.js";
import type { pinnedHttpsGet } from "./pinned-https.js";
import { readBoundedBytes } from "./transport.js";
import { validatedHttpsGet } from "./validated-https.js";

const MEDIA_HOSTS = {
  github: ["avatars.githubusercontent.com"],
  spotify: ["i.scdn.co"],
  steam: [
    "avatars.steamstatic.com",
    "avatars.akamai.steamstatic.com",
    "avatars.fastly.steamstatic.com",
    "media.steampowered.com",
  ],
} as const satisfies Record<string, readonly string[]>;

export type CardMediaProvider = keyof typeof MEDIA_HOSTS;

const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** A pack-scoped, credential-free media loader. It rejects redirects. */
export function createCardMediaLoader(
  provider: CardMediaProvider,
  options: {
    maxBytes: number;
    lookup?: HttpLookup;
    get?: typeof pinnedHttpsGet;
  },
): (url: URL, signal: AbortSignal) => Promise<Uint8Array | undefined> {
  if (!Number.isInteger(options.maxBytes) || options.maxBytes < 1) {
    throw new RangeError("Card media limit must be a positive byte count");
  }
  const hosts = new Set<string>(MEDIA_HOSTS[provider]);
  const lookup =
    options.lookup ??
    ((hostname) => dnsPromises.lookup(hostname, { all: true }));
  return async (url, signal) => {
    signal.throwIfAborted();
    if (
      url.protocol !== "https:" ||
      !hosts.has(url.hostname) ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      url.hash !== "" ||
      url.href.length > 2048
    ) {
      return undefined;
    }
    const response = await validatedHttpsGet({
      url,
      lookup,
      signal,
      get: options.get,
      headers: {
        Accept: "image/png, image/jpeg, image/webp",
        "Accept-Encoding": "identity",
        "User-Agent": "profile-bits-card-media/1",
      },
    });
    const type = response.headers
      .get("content-type")
      ?.split(";", 1)[0]
      ?.trim()
      .toLowerCase();
    const encoding = response.headers
      .get("content-encoding")
      ?.trim()
      .toLowerCase();
    if (
      response.status !== 200 ||
      !TYPES.has(type ?? "") ||
      (encoding !== undefined && encoding !== "identity")
    ) {
      void response.body?.cancel().catch(() => undefined);
      return undefined;
    }
    return readBoundedBytes(response, options.maxBytes, signal);
  };
}
