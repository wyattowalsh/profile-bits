type ByteResponse = {
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
};

export class BodyLimitError extends Error {
  override readonly name = "BodyLimitError";

  constructor(limit: number) {
    super(`Response exceeds ${limit} bytes`);
  }
}

/** Stop waiting on abort and optionally dispose of a result delivered afterward. */
export async function waitWithSignal<T>(
  start: () => Promise<T>,
  signal?: AbortSignal,
  discard?: (result: T) => void,
): Promise<T> {
  if (signal === undefined) {
    return start();
  }
  signal.throwIfAborted();
  const aborted = Promise.withResolvers<never>();
  const onAbort = () => aborted.reject(signal.reason);
  signal.addEventListener("abort", onAbort, { once: true });
  const operation = Promise.resolve().then(() => {
    signal.throwIfAborted();
    return start();
  });
  try {
    return await Promise.race([operation, aborted.promise]);
  } catch (error) {
    if (signal.aborted && discard !== undefined) {
      void operation.then(discard).catch(() => undefined);
    }
    throw error;
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

export function discardBody(response: Pick<ByteResponse, "body">): void {
  void response.body?.cancel().catch(() => undefined);
}

/** Enforce decoded byte limits even for chunked or misleading responses. */
export async function readBoundedBytes(
  response: ByteResponse,
  limit: number,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  await readBodyChunks(
    response,
    limit,
    (chunk) => {
      chunks.push(chunk);
      size += chunk.byteLength;
      return undefined;
    },
    signal,
    true,
  );
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** Consume a bounded decoded prefix, stopping as soon as the selected value exists. */
export function readBoundedPrefix<T>(
  response: ByteResponse,
  limit: number,
  accept: (chunk: Uint8Array) => T | undefined,
  signal?: AbortSignal,
): Promise<T | undefined> {
  return readBodyChunks(response, limit, accept, signal, false);
}

async function readBodyChunks<T>(
  response: ByteResponse,
  limit: number,
  accept: (chunk: Uint8Array) => T | undefined,
  signal: AbortSignal | undefined,
  wholeBody: boolean,
): Promise<T | undefined> {
  const reader = response.body?.getReader();
  const cancel = () => {
    void reader?.cancel().catch(() => undefined);
  };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    if (wholeBody && Number(response.headers.get("content-length")) > limit) {
      throw new BodyLimitError(limit);
    }
    let size = 0;
    if (reader !== undefined) {
      for (;;) {
        const { done, value } = await reader.read();
        signal?.throwIfAborted();
        if (done) {
          break;
        }
        const remaining = limit - size;
        if (value.byteLength > remaining) {
          if (!wholeBody && remaining > 0) {
            const result = accept(value.subarray(0, remaining));
            if (result !== undefined) {
              return result;
            }
          }
          throw new BodyLimitError(limit);
        }
        size += value.byteLength;
        const result = accept(value);
        if (result !== undefined) {
          return result;
        }
      }
    }
    return undefined;
  } finally {
    signal?.removeEventListener("abort", cancel);
    cancel();
    reader?.releaseLock();
  }
}

/** Preserve provider timing. A caller with a shorter remaining budget must stop. */
export function retryDelayMs(
  headers: ByteResponse["headers"],
  now: number,
  fallback: number,
): number {
  const retry = headers.get("retry-after")?.trim();
  if (retry) {
    if (/^\d+$/.test(retry)) {
      return Number(retry) * 1_000;
    }
    const retryAt = Date.parse(retry);
    if (Number.isFinite(retryAt)) {
      return Math.max(0, retryAt - now);
    }
  }
  const reset = headers.get("x-ratelimit-reset");
  if (
    headers.get("x-ratelimit-remaining") === "0" &&
    reset &&
    /^\d+$/.test(reset)
  ) {
    return Math.max(0, Number(reset) * 1_000 - now);
  }
  return fallback;
}
