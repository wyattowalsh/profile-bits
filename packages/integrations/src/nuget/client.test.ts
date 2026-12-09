import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  NUGET_MAX_BYTES,
  NUGET_TIMEOUT_MS,
} from "../../../core/src/catalog/nuget.ts";
import {
  assertNugetActionToken,
  nugetAuthorizationHeader,
  nugetRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedNugetUrl,
  classifyNugetHttp,
  createNugetClient,
  getSharedNugetClient,
  NUGET_USER_AGENT,
  NugetClient,
  nugetQueryUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  totalHits: 1,
  data: [
    {
      id: "Newtonsoft.Json",
      version: "13.0.3",
      description: " JSON ",
      totalDownloads: 1000,
      authors: " James ",
      versions: [
        {
          version: "13.0.1",
          downloads: 2,
        },
        {
          version: "13.0.3",
          downloads: 0,
        },
      ],
      extra: true,
    },
  ],
};

const EXPECTED = {
  id: "Newtonsoft.Json",
  version: "13.0.3",
  description: "JSON",
  totalDownloads: 1000,
  authors: "James",
  series: [2, 0],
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

describe("nuget client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(NUGET_TIMEOUT_MS).toBe(10_000);
    expect(NUGET_MAX_BYTES).toBe(1_048_576);
    expect(NUGET_USER_AGENT).toBe("profile-bits");
    expect(nugetRequiresAuthorization()).toBe(false);
    expect(nugetAuthorizationHeader()).toEqual({});
    expect("Authorization" in nugetAuthorizationHeader()).toBe(false);
    expect(() => assertNugetActionToken(undefined)).not.toThrow();
    expect(() => assertNugetActionToken("")).not.toThrow();
    expect(() => assertNugetActionToken("   ")).not.toThrow();
    expect(() => new NugetClient({ token: "", fetch: vi.fn() })).not.toThrow();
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
    const first = getSharedNugetClient(run, { fetch: fetchMock });
    const second = getSharedNugetClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedNugetClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createNugetClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new NugetClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<NugetClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" Newtonsoft.Json ");
      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual(
      [nugetQueryUrl("Newtonsoft.Json")].filter((url) => url !== undefined),
    );
    expect(urls[0]).toBe(
      "https://azuresearch-usnc.nuget.org/query?q=packageid%3ANewtonsoft.Json",
    );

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
    await client.fetchDump("Newtonsoft.Json");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new NugetClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "NugetClientError",
    });
    await expect(client.fetchDump("../evil")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new NugetClient({ fetch: fetchMock });
      await expect(client.fetchDump("Newtonsoft.Json")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyNugetHttp(status)).toBe("fail_widget");
    }
    expect(classifyNugetHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new NugetClient({ fetch: redirecting }).fetchDump("Newtonsoft.Json"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new NugetClient({ fetch: timingOut }).fetchDump("Newtonsoft.Json"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new NugetClient({ fetch: oversized }).fetchDump("Newtonsoft.Json"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() =>
      assertPinnedNugetUrl(
        "https://azuresearch-usnc.nuget.org/query?q=packageid%3ANewtonsoft.Json",
      ),
    ).not.toThrow();
    expect(() =>
      assertPinnedNugetUrl(
        "http://azuresearch-usnc.nuget.org/query?q=packageid:Newtonsoft.Json",
      ),
    ).toThrow(/https only/);
    expect(() => assertPinnedNugetUrl("https://evil.example/query")).toThrow(
      /pinned host/,
    );
    expect(() =>
      assertPinnedNugetUrl(
        "https://user:pass@azuresearch-usnc.nuget.org/query?q=packageid:Newtonsoft.Json",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedNugetUrl(
        "https://azuresearch-usnc.nuget.org/query?q=packageid%3ANewtonsoft.Json#x",
      ),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedNugetUrl("https://azuresearch-usnc.nuget.org/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new NugetClient({ fetch: fetchMock });
    await expect(client.fetchDump("Newtonsoft.Json")).rejects.toThrow(
      /invalid json/,
    );
  });
});
