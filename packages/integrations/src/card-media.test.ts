import { expect, it, vi } from "vitest";
import { createCardMediaLoader } from "./card-media.js";
import type { HttpLookup } from "./http/ssrf.js";
import type { pinnedHttpsGet } from "./pinned-https.js";

const AVATAR = new URL("https://avatars.githubusercontent.com/u/1?v=4");
const ADDRESS = { address: "185.199.108.133", family: 4 };
const signal = () => new AbortController().signal;

it("connects only through validated provider addresses and sends no credentials", async () => {
  const lookup = vi.fn<HttpLookup>().mockResolvedValue([ADDRESS]);
  const get = vi.fn<typeof pinnedHttpsGet>().mockResolvedValue(
    new Response(new Uint8Array([1, 2, 3]), {
      headers: { "Content-Type": "image/png" },
    }),
  );
  const load = createCardMediaLoader("github", { maxBytes: 4, get, lookup });
  const requestSignal = signal();
  await expect(load(AVATAR, requestSignal)).resolves.toEqual(
    new Uint8Array([1, 2, 3]),
  );
  expect(lookup).toHaveBeenCalledExactlyOnceWith(AVATAR.hostname, {
    all: true,
  });
  expect(get).toHaveBeenCalledExactlyOnceWith(
    AVATAR,
    [ADDRESS],
    requestSignal,
    {
      Accept: "image/png, image/jpeg, image/webp",
      "Accept-Encoding": "identity",
      "User-Agent": "profile-bits-card-media/1",
    },
  );
  await expect(
    load(new URL("https://i.scdn.co/image/art"), requestSignal),
  ).resolves.toBeUndefined();
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledTimes(1);
});

it("rejects nonpublic DNS before any connection", async () => {
  const lookup = vi
    .fn<HttpLookup>()
    .mockResolvedValue([ADDRESS, { address: "127.0.0.1", family: 4 }]);
  const get = vi.fn<typeof pinnedHttpsGet>();
  const load = createCardMediaLoader("github", { maxBytes: 4, get, lookup });
  await expect(load(AVATAR, signal())).rejects.toThrow("blocked address");
  expect(get).not.toHaveBeenCalled();
});

it("does not follow redirects or read an unapproved or oversized body", async () => {
  const lookup = vi.fn<HttpLookup>().mockResolvedValue([ADDRESS]);
  const get = vi
    .fn<typeof pinnedHttpsGet>()
    .mockResolvedValueOnce(
      new Response("redirect", {
        status: 302,
        headers: { Location: AVATAR.href },
      }),
    )
    .mockResolvedValueOnce(
      new Response("not approved", {
        headers: { "Content-Type": "image/svg+xml" },
      }),
    )
    .mockResolvedValueOnce(
      new Response(new Uint8Array(5), {
        headers: { "Content-Type": "image/png" },
      }),
    );
  const load = createCardMediaLoader("github", { maxBytes: 4, get, lookup });
  await expect(load(AVATAR, signal())).resolves.toBeUndefined();
  await expect(load(AVATAR, signal())).resolves.toBeUndefined();
  await expect(load(AVATAR, signal())).rejects.toThrow(
    "Response exceeds 4 bytes",
  );
  expect(get).toHaveBeenCalledTimes(3);
});
