import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  MASTODON_MAX_REDIRECTS,
  MASTODON_REDIRECT,
} from "../../../core/src/catalog/mastodon.ts";
import { HTTP_MAX_REDIRECTS } from "../http/ssrf.ts";
import {
  assertMastodonActionToken,
  mastodonAuthorizationHeader,
  mastodonRequiresAuthorization,
} from "./auth.js";
import {
  assertMastodonHop,
  assertNotRestLanguages,
  classifyMastodonHttp,
  createMastodonClient,
  getSharedMastodonClient,
  MASTODON_MAX_BYTES,
  MASTODON_TIMEOUT_MS,
  MastodonClient,
  mastodonLookupUrl,
  mastodonStatusesUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const ACCOUNT = {
  id: "7",
  username: "Gargron",
  acct: "Gargron",
  display_name: "Eugen",
  avatar: "https://cdn.example/a.png",
};

const STATUSES = [
  { id: "1", created_at: "2026-03-01T00:00:00.000Z", content: "<p>Hello</p>" },
];

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  return input.url;
}

const lookup = async () => [{ address: "1.1.1.1", family: 4 }];

function router(account: unknown = ACCOUNT, statuses: unknown = STATUSES) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/api/v1/accounts/lookup?")) {
      return jsonResponse(account);
    }
    if (url.includes("/statuses")) {
      return jsonResponse(statuses);
    }
    return jsonResponse({}, 404);
  });
}

describe("mastodon client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and uses the SSRF gate", () => {
    expect(MASTODON_TIMEOUT_MS).toBe(10_000);
    expect(MASTODON_MAX_BYTES).toBe(1_048_576);
    expect(MASTODON_MAX_REDIRECTS).toBe(HTTP_MAX_REDIRECTS);
    expect(mastodonRequiresAuthorization()).toBe(false);
    expect(mastodonAuthorizationHeader()).toEqual({});
    expect(() => assertMastodonActionToken(undefined)).not.toThrow();
    expect(
      () => new MastodonClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(MASTODON_REDIRECT).toBe("manual");
    expect(CLIENT_SOURCE).toContain("redirect: MASTODON_REDIRECT");
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toContain("../http/client.ts");
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedMastodonClient(run, { fetch: fetchMock, lookup });
    expect(getSharedMastodonClient(run, { fetch: vi.fn(), lookup })).toBe(
      first,
    );
    expect(createMastodonClient({ fetch: fetchMock, lookup })).not.toBe(first);
  });

  it("looks up the account then loads statuses on the instance host", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new MastodonClient({
      token: "secret-token",
      fetch: fetchMock,
      lookup,
    });
    const dump = await client.fetchDump(" Gargron ", "Mastodon.Social");
    expect(dump).toEqual({
      profile: {
        id: "7",
        name: "Eugen",
        handle: "Gargron",
        username: "Gargron",
        displayName: "Eugen",
        avatar: "https://cdn.example/a.png",
      },
      posts: [{ label: "Hello", time: "2026-03-01T00:00:00.000Z" }],
    });
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      mastodonLookupUrl("mastodon.social", "Gargron"),
      mastodonStatusesUrl("mastodon.social", "7"),
    ]);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("manual");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    timeout.mockRestore();
    await client.fetchDump("Gargron", "mastodon.social");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new MastodonClient({ fetch: fetchMock, lookup });
    await expect(
      client.fetchDump("   ", "mastodon.social"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "mastodon empty user — fail_widget",
    });
    await expect(
      client.fetchDump("Gargron", "http://mastodon.social"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyMastodonHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      const client = new MastodonClient({ fetch: fetchMock, lookup });
      await expect(
        client.fetchDump("Gargron", "mastodon.social"),
      ).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects a private host, an http url, and a body over 1 MiB", async () => {
    const fetchMock = vi.fn();
    const blocked = new MastodonClient({
      fetch: fetchMock,
      lookup: async () => [{ address: "127.0.0.1", family: 4 }],
    });
    await expect(
      blocked.fetchDump("ada", "social.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "mastodon private host — fail_widget",
    });
    await expect(
      new MastodonClient({ fetch: fetchMock, lookup }).fetchDump(
        "ada",
        "10.0.0.1",
      ),
    ).rejects.toMatchObject({ outcome: "fail_widget" });
    expect(() =>
      assertMastodonHop(
        "http://mastodon.social/api/v1/accounts/lookup?acct=ada",
      ),
    ).toThrow(/https only/);
    expect(fetchMock).not.toHaveBeenCalled();
    const oversized = new MastodonClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(MASTODON_MAX_BYTES + 1),
        }),
      ),
      lookup,
    });
    await expect(oversized.fetchDump("ada", "mastodon.social")).rejects.toThrow(
      /1 MiB/,
    );
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });

  it("follows one public redirect and stops after the hop cap", async () => {
    let hops = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("/statuses")) {
        return jsonResponse(STATUSES);
      }
      hops += 1;
      if (hops === 1) {
        return new Response(null, {
          status: 302,
          headers: {
            location:
              "https://mastodon.social/api/v1/accounts/lookup?acct=Gargron",
          },
        });
      }
      return jsonResponse(ACCOUNT);
    });
    const client = new MastodonClient({ fetch: fetchMock, lookup });
    const dump = await client.fetchDump("Gargron", "mastodon.social");
    expect(dump.profile.handle).toBe("Gargron");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const loop = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: {
            location: "https://mastodon.social/api/v1/accounts/lookup?acct=a",
          },
        }),
    );
    await expect(
      new MastodonClient({ fetch: loop, lookup }).fetchDump(
        "a",
        "mastodon.social",
      ),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "mastodon too many redirects — fail_widget",
    });
    expect(loop).toHaveBeenCalledTimes(MASTODON_MAX_REDIRECTS + 1);
  });
});
