import { describe, expect, it, vi } from "vitest";
import {
  BodyLimitError,
  readBoundedBytes,
  readBoundedPrefix,
  retryDelayMs,
} from "./transport.js";

describe("readBoundedBytes", () => {
  it("accepts an exact-size body", async () => {
    expect(await readBoundedBytes(new Response("\u00e9"), 2)).toEqual(
      new TextEncoder().encode("\u00e9"),
    );
  });

  it.each(["1", "100", null])(
    "enforces a byte limit with Content-Length %s",
    async (length) => {
      const canceled = vi.fn();
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(10));
        },
        cancel: canceled,
      });
      const headers = new Headers(
        length === null ? {} : { "content-length": length },
      );
      await expect(
        readBoundedBytes({ body, headers }, 8),
      ).rejects.toBeInstanceOf(BodyLimitError);
      expect(canceled).toHaveBeenCalledOnce();
      expect(body.locked).toBe(false);
    },
  );

  it("cancels a pending read even when the stream has not produced bytes", async () => {
    const abort = new AbortController();
    const canceled = vi.fn();
    const body = new ReadableStream({ cancel: canceled });
    const pending = readBoundedBytes(
      { body, headers: new Headers() },
      16,
      abort.signal,
    );
    abort.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(canceled).toHaveBeenCalledOnce();
  });
});

describe("readBoundedPrefix", () => {
  it("stops after projecting a value inside the byte window of an oversized response", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("prefix-and-a-long-tail"));
      },
      cancel,
    });
    const accept = vi.fn((bytes: Uint8Array) =>
      new TextDecoder().decode(bytes),
    );
    await expect(
      readBoundedPrefix(
        { body, headers: new Headers({ "content-length": "5000" }) },
        6,
        accept,
      ),
    ).resolves.toBe("prefix");
    expect(accept).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledOnce();
    expect(body.locked).toBe(false);
  });

  it("rejects an incomplete projection at the boundary of a larger stream", async () => {
    await expect(
      readBoundedPrefix(new Response("unusable"), 4, () => undefined),
    ).rejects.toBeInstanceOf(BodyLimitError);
  });
});

describe("retryDelayMs", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");

  it.each([
    [{ "retry-after": "3" }, 3_000],
    [{ "retry-after": "Wed, 09 Dec 2026 12:00:02 GMT" }, 2_000],
    [
      {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(now / 1_000 + 120),
      },
      120_000,
    ],
    [
      {
        "x-ratelimit-remaining": "9",
        "x-ratelimit-reset": String(now / 1_000 + 120),
      },
      500,
    ],
    [{ "retry-after": "unknown" }, 500],
  ])("honors retry metadata %j", (headers, expected) => {
    expect(
      retryDelayMs(new Headers(headers as Record<string, string>), now, 500),
    ).toBe(expected);
  });
});
