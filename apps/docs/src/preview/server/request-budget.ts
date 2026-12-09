const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const BODY_TIMEOUT_MS = 5_000;

type JsonRead =
  | { value: unknown }
  | { status: 400 | 408 | 413 | 415; error: string };

export async function readPreviewJson(request: Request): Promise<JsonRead> {
  const mediaType = request.headers.get("content-type")?.split(";")[0];
  if (mediaType?.trim().toLowerCase() !== "application/json") {
    return { status: 415, error: "Expected application/json" };
  }
  const reader = request.body?.getReader();
  if (reader === undefined) {
    return { status: 400, error: "Invalid JSON" };
  }

  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(BODY_TIMEOUT_MS),
  ]);
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener("abort", cancel, { once: true });

  try {
    signal.throwIfAborted();
    const declared = request.headers.get("content-length");
    if (declared !== null && Number(declared) > MAX_REQUEST_BYTES) {
      return { status: 413, error: "Preview request is too large" };
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let json = "";
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        return { status: 413, error: "Preview request is too large" };
      }
      json += decoder.decode(value, { stream: true });
    }
    return { value: JSON.parse(json + decoder.decode()) as unknown };
  } catch {
    return signal.aborted
      ? { status: 408, error: "Preview request interrupted" }
      : { status: 400, error: "Invalid JSON" };
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

export function encodePreviewJson(
  preview: PreviewResponse,
): string | undefined {
  let imageBytes = 0;
  for (const file of preview.files) {
    imageBytes +=
      file.bytesBase64.length + (file.layoutBytesBase64?.length ?? 0);
    if (imageBytes > MAX_RESPONSE_BYTES) {
      return undefined;
    }
  }
  const encoded = JSON.stringify(preview);
  return Buffer.byteLength(encoded, "utf8") <= MAX_RESPONSE_BYTES
    ? encoded
    : undefined;
}

import type { PreviewResponse } from "../types";
