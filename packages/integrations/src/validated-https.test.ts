import { expect, it, vi } from "vitest";
import { createGitlabClient, type GitlabRunContext } from "./gitlab/client.js";
import type { HttpLookup } from "./http/ssrf.js";
import { createLemmyClient } from "./lemmy/client.js";
import { createMastodonClient } from "./mastodon/client.js";
import type { pinnedHttpsGet } from "./pinned-https.js";

const publicAddress = { address: "1.1.1.1", family: 4 };
type PinnedInputs = Pick<GitlabRunContext, "get" | "lookup">;

it.each([
  {
    host: "gitlab.com",
    client: (options: PinnedInputs) =>
      createGitlabClient(options).fetchDump("ada"),
  },
  {
    host: "lemmy.ml",
    client: (options: PinnedInputs) =>
      createLemmyClient(options).fetchDump("ada", "lemmy.ml"),
  },
  {
    host: "mastodon.social",
    client: (options: PinnedInputs) =>
      createMastodonClient(options).fetchDump("ada", "mastodon.social"),
  },
])("pins the validated address set for $host", async ({ host, client }) => {
  const get = vi
    .fn<typeof pinnedHttpsGet>()
    .mockResolvedValue(new Response(null, { status: 404 }));
  const lookup = vi.fn<HttpLookup>().mockResolvedValue([publicAddress]);
  const unrelated = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("unexpected ambient fetch"));
  try {
    await expect(client({ get, lookup })).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
    });
    expect(lookup).toHaveBeenCalledExactlyOnceWith(host, { all: true });
    const call = get.mock.calls[0];
    expect(call?.[0]?.hostname).toBe(host);
    expect(call?.[1]).toEqual([publicAddress]);
    expect(unrelated).not.toHaveBeenCalled();
  } finally {
    unrelated.mockRestore();
  }
});

it("stops without a connection when a DNS lookup is canceled", async () => {
  const started = Promise.withResolvers<void>();
  const lookup = vi.fn<HttpLookup>(() => {
    started.resolve();
    return new Promise(() => {});
  });
  const get = vi.fn<typeof pinnedHttpsGet>();
  const controller = new AbortController();
  const client = createLemmyClient({ get, lookup, signal: controller.signal });
  const operation = client.fetchDump("ada", "lemmy.ml");
  await started.promise;
  controller.abort();
  await expect(operation).rejects.toMatchObject({ outcome: "fail_widget" });
  expect(get).not.toHaveBeenCalled();
});
