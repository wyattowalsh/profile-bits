import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  BITBUCKET_MAX_BYTES,
  BITBUCKET_TIMEOUT_MS,
} from "../../../core/src/catalog/bitbucket.ts";
import {
  assertBitbucketActionToken,
  bitbucketAuthorizationHeader,
  bitbucketRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedBitbucketUrl,
  BITBUCKET_USER_AGENT,
  BitbucketClient,
  bitbucketReposUrl,
  bitbucketUserUrl,
  classifyBitbucketHttp,
  createBitbucketClient,
  getSharedBitbucketClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  profile: {
    display_name: " Atlassian ",
    nickname: "atlassian",
    links: {
      avatar: {
        href: "https://bitbucket.org/account/atlassian/avatar/32/",
      },
    },
    extra: true,
  },
  repos: {
    values: [
      {
        name: " atlas ",
        language: " python ",
        extra: true,
      },
    ],
  },
};

const EXPECTED = {
  name: "Atlassian",
  avatar: "https://bitbucket.org/account/atlassian/avatar/32/",
  repos: [
    {
      title: "atlas",
      meta: "python",
    },
  ],
};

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

function router(status = 200): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/repositories/")) {
      return jsonResponse(RAW.repos, status);
    }
    return jsonResponse(RAW.profile, status);
  });
}

describe("bitbucket client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(BITBUCKET_TIMEOUT_MS).toBe(10_000);
    expect(BITBUCKET_MAX_BYTES).toBe(1_048_576);
    expect(BITBUCKET_USER_AGENT).toBe("profile-bits");
    expect(bitbucketRequiresAuthorization()).toBe(false);
    expect(bitbucketAuthorizationHeader()).toEqual({});
    expect("Authorization" in bitbucketAuthorizationHeader()).toBe(false);
    expect(() => assertBitbucketActionToken(undefined)).not.toThrow();
    expect(() => assertBitbucketActionToken("")).not.toThrow();
    expect(() => assertBitbucketActionToken("   ")).not.toThrow();
    expect(
      () => new BitbucketClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedBitbucketClient(run, { fetch: fetchMock });
    const second = getSharedBitbucketClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedBitbucketClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createBitbucketClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new BitbucketClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<BitbucketClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" atlassian ");
      expect(timeout).toHaveBeenCalledTimes(2);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual(
      [bitbucketUserUrl("atlassian"), bitbucketReposUrl("atlassian")].filter(
        (url) => url !== undefined,
      ),
    );
    expect(urls[0]).toBe("https://api.bitbucket.org/2.0/users/atlassian");
    expect(urls[1]).toBe(
      "https://api.bitbucket.org/2.0/repositories/atlassian",
    );
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.body).toBeUndefined();
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("atlassian");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new BitbucketClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "BitbucketClientError",
    });
    await expect(client.fetchDump("bad/name")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new BitbucketClient({ fetch: fetchMock });
      await expect(client.fetchDump("atlassian")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyBitbucketHttp(status)).toBe("fail_widget");
    }
    expect(classifyBitbucketHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new BitbucketClient({ fetch: redirecting }).fetchDump("atlassian"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new BitbucketClient({ fetch: timingOut }).fetchDump("atlassian"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new BitbucketClient({ fetch: oversized }).fetchDump("atlassian"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() =>
      assertPinnedBitbucketUrl("https://api.bitbucket.org/2.0/users/atlassian"),
    ).not.toThrow();
    expect(() =>
      assertPinnedBitbucketUrl("http://api.bitbucket.org/2.0/users/atlassian"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedBitbucketUrl("https://evil.example/2.0/users/atlassian"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedBitbucketUrl(
        "https://user:pass@api.bitbucket.org/2.0/users/atlassian",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedBitbucketUrl(
        "https://api.bitbucket.org/2.0/users/atlassian#x",
      ),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedBitbucketUrl("https://api.bitbucket.org/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new BitbucketClient({ fetch: fetchMock });
    await expect(client.fetchDump("atlassian")).rejects.toThrow(/invalid json/);
  });
});
