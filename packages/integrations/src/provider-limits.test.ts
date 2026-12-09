import { expect, it, vi } from "vitest";
import { createChesscomClient } from "./chesscom/client.js";
import { HTTP_MAX_BYTES } from "./http/ssrf.js";
import { createLeetcodeClient } from "./leetcode/client.js";
import { createLichessClient } from "./lichess/client.js";
import { createSteamClient } from "./steam/client.js";

type FetchPort = typeof fetch;

it.each([
  {
    provider: "chess.com",
    load: (fetch: FetchPort) =>
      createChesscomClient({ fetch }).fetchDump("ada"),
  },
  {
    provider: "Lichess",
    load: (fetch: FetchPort) => createLichessClient({ fetch }).fetchDump("ada"),
  },
  {
    provider: "LeetCode",
    load: (fetch: FetchPort) =>
      createLeetcodeClient({ fetch }).fetchDump("ada"),
  },
  {
    provider: "Steam",
    load: (fetch: FetchPort) =>
      createSteamClient({ fetch, token: "fixture-key" }).fetchDump(
        "76561198000000000",
      ),
  },
])("bounds streamed decoded bytes from $provider", async ({ load }) => {
  const cancel = vi.fn();
  const fetch = vi.fn<FetchPort>(
    async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start() {},
          pull(controller) {
            controller.enqueue(new Uint8Array(HTTP_MAX_BYTES + 1));
          },
          cancel,
        }),
      ),
  );
  await expect(load(fetch)).rejects.toMatchObject({
    outcome: "fail_widget",
    message: expect.stringContaining("body too large"),
  });
  expect(cancel).toHaveBeenCalled();
  for (const [, init] of fetch.mock.calls) {
    expect(init).toMatchObject({
      redirect: "error",
      signal: expect.any(AbortSignal),
    });
  }
});
