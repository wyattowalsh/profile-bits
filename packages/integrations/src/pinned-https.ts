import type { LookupAddress } from "node:dns";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";

type PinnedResponse = {
  status: number;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
};

/** Connect via addresses validated by the caller while preserving HTTPS host identity. */
export function pinnedHttpsGet(
  url: URL,
  addresses: readonly LookupAddress[],
  signal: AbortSignal,
  headers: Record<string, string>,
): Promise<PinnedResponse> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException("HTTPS request interrupted", "AbortError"),
      );
      return;
    }

    let settled = false;
    let req: ReturnType<typeof httpsRequest>;

    const onAbort = (): void => {
      req.destroy(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException("HTTPS request interrupted", "AbortError"),
      );
    };
    const stopAbort = (): void => {
      signal.removeEventListener("abort", onAbort);
    };
    const succeed = (response: PinnedResponse): void => {
      if (settled) {
        return;
      }
      settled = true;
      stopAbort();
      resolve(response);
    };
    const fail = (error: unknown): void => {
      if (settled) {
        return;
      }
      settled = true;
      stopAbort();
      reject(error);
    };

    req = httpsRequest(
      url,
      {
        method: "GET",
        agent: false,
        servername: url.hostname,
        headers,
        signal,
        lookup(hostname, options, callback) {
          const all = typeof options === "object" && options.all === true;
          if (all) {
            callback(null, [...addresses] as LookupAddress[]);
            return;
          }
          const family =
            typeof options === "object" ? options.family : undefined;
          const match =
            family === 4 || family === 6
              ? addresses.find((entry) => entry.family === family)
              : addresses[0];
          if (match == null) {
            const error = new Error(`ENOTFOUND ${hostname}`);
            callback(error, "", 4);
            return;
          }
          callback(null, match.address, match.family);
        },
      },
      (res) => {
        succeed({
          status: res.statusCode ?? 0,
          headers: {
            get(name) {
              const raw = res.headers[name.toLowerCase()];
              if (raw == null) {
                return null;
              }
              return Array.isArray(raw) ? raw.join(", ") : raw;
            },
          },
          body: Readable.toWeb(res) as ReadableStream<Uint8Array>,
        });
      },
    );
    signal.addEventListener("abort", onAbort, { once: true });
    req.on("error", fail);
    req.on("close", stopAbort);
    req.end();
  });
}
