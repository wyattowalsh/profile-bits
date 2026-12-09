import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  PACKAGIST_MAX_BYTES,
  PACKAGIST_TIMEOUT_MS,
} from "../../../core/src/catalog/packagist.ts";
import {
  assertPackagistActionToken,
  packagistAuthorizationHeader,
  packagistRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedPackagistUrl,
  classifyPackagistHttp,
  createPackagistClient,
  getSharedPackagistClient,
  PACKAGIST_USER_AGENT,
  PackagistClient,
  packagistPackageUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  minified: "composer/2.0",
  packages: {
    "monolog/monolog": [
      {
        name: "monolog/monolog",
        description: " Logs ",
        version: "3.0.0",
        type: "library",
        license: ["MIT"],
        downloads: 10,
        extra: true,
      },
      {
        name: "monolog/monolog",
        version: "2.0.0",
        downloads: 4,
      },
    ],
  },
};

const EXPECTED = {
  name: "monolog/monolog",
  description: "Logs",
  version: "3.0.0",
  type: "library",
  license: "MIT",
  downloads: [4, 10],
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

function router(status = 200, body: unknown = RAW): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    return jsonResponse(body, status);
  });
}

describe("packagist client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(PACKAGIST_TIMEOUT_MS).toBe(10_000);
    expect(PACKAGIST_MAX_BYTES).toBe(1_048_576);
    expect(PACKAGIST_USER_AGENT).toBe("profile-bits");
    expect(packagistRequiresAuthorization()).toBe(false);
    expect(packagistAuthorizationHeader()).toEqual({});
    expect("Authorization" in packagistAuthorizationHeader()).toBe(false);
    expect(() => assertPackagistActionToken(undefined)).not.toThrow();
    expect(() => assertPackagistActionToken("")).not.toThrow();
    expect(() => assertPackagistActionToken("   ")).not.toThrow();
    expect(
      () => new PackagistClient({ token: "", fetch: vi.fn() }),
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
    const first = getSharedPackagistClient(run, { fetch: fetchMock });
    const second = getSharedPackagistClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedPackagistClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createPackagistClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new PackagistClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<PackagistClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" monolog/monolog ");
      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual(
      [packagistPackageUrl("monolog/monolog")].filter(
        (url) => url !== undefined,
      ),
    );
    expect(urls[0]).toBe("https://repo.packagist.org/p2/monolog/monolog.json");

    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("monolog/monolog");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new PackagistClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "PackagistClientError",
    });
    await expect(client.fetchDump("monolog")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new PackagistClient({ fetch: fetchMock });
      await expect(client.fetchDump("monolog/monolog")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyPackagistHttp(status)).toBe("fail_widget");
    }
    expect(classifyPackagistHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new PackagistClient({ fetch: redirecting }).fetchDump("monolog/monolog"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new PackagistClient({ fetch: timingOut }).fetchDump("monolog/monolog"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new PackagistClient({ fetch: oversized }).fetchDump("monolog/monolog"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() =>
      assertPinnedPackagistUrl(
        "https://repo.packagist.org/p2/monolog/monolog.json",
      ),
    ).not.toThrow();
    expect(() =>
      assertPinnedPackagistUrl(
        "http://repo.packagist.org/p2/monolog/monolog.json",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedPackagistUrl("https://evil.example/p2/monolog/monolog.json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedPackagistUrl(
        "https://user:pass@repo.packagist.org/p2/monolog/monolog.json",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedPackagistUrl(
        "https://repo.packagist.org/p2/monolog/monolog.json#x",
      ),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedPackagistUrl("https://repo.packagist.org/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new PackagistClient({ fetch: fetchMock });
    await expect(client.fetchDump("monolog/monolog")).rejects.toThrow(
      /invalid json/,
    );
  });
});
