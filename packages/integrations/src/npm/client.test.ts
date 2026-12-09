import { describe, expect, it, vi } from "vitest";
import { npmAuthorizationHeader, npmRequiresAuthorization } from "./auth.js";
import {
  assertPinnedNpmUrl,
  classifyNpmHttp,
  createNpmClient,
  NPM_FAIL_WIDGET_STATUSES,
  NPM_MAX_BYTES,
  NPM_TIMEOUT_MS,
  NpmClientError,
  normalizeNpmPackageName,
  npmDownloadsUrl,
  npmLatestUrl,
  npmRegistryUrl,
} from "./client.js";

const DOWNLOADS = {
  downloads: [
    { day: "2026-10-01", downloads: 4 },
    { day: "2026-10-02", downloads: 0 },
  ],
  package: "react",
  extra: true,
};

const REGISTRY = {
  name: "react",
  description: "UI library",
  license: "MIT",
  "dist-tags": { latest: "19.0.0" },
  unexpected: 1,
};

function jsonResponse(
  status: number,
  body: unknown,
  headers?: Record<string, string>,
): Response {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  });
}

function okFetch() {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("api.npmjs.org/downloads/")) {
      return jsonResponse(200, DOWNLOADS);
    }
    if (url.includes("registry.npmjs.org/")) {
      return jsonResponse(200, REGISTRY);
    }
    throw new Error(`unexpected ${url}`);
  });
}

describe("npm client", () => {
  it("pins package urls and sends no Authorization", () => {
    expect(npmRequiresAuthorization()).toBe(false);
    expect(npmAuthorizationHeader()).toEqual({});
    expect("Authorization" in npmAuthorizationHeader()).toBe(false);
    expect(NPM_TIMEOUT_MS).toBe(10_000);
    expect(NPM_MAX_BYTES).toBe(1_048_576);
    expect(NPM_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
    expect(npmDownloadsUrl("react")).toBe(
      "https://api.npmjs.org/downloads/range/last-month/react",
    );
    expect(npmRegistryUrl("react")).toBe("https://registry.npmjs.org/react");
    expect(npmDownloadsUrl("@types/node")).toBe(
      "https://api.npmjs.org/downloads/range/last-month/%40types/node",
    );
    expect(npmRegistryUrl("@types/node")).toBe(
      "https://registry.npmjs.org/%40types%2Fnode",
    );
    expect(() =>
      assertPinnedNpmUrl(
        "http://api.npmjs.org/downloads/range/last-month/react",
      ),
    ).toThrow(NpmClientError);
    expect(() => assertPinnedNpmUrl("https://evil.test/react")).toThrow(
      NpmClientError,
    );
    for (const status of NPM_FAIL_WIDGET_STATUSES) {
      expect(classifyNpmHttp(status)).toBe("fail_widget");
    }
    expect(classifyNpmHttp(200)).toBe("render");
    expect(classifyNpmHttp(302)).toBe("fail_widget");
    expect(classifyNpmHttp(500)).toBe("fail_widget");
  });

  it("GETs downloads and the registry for the package name", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => new AbortController().signal);
    const fetchImpl = okFetch();
    const client = createNpmClient({ fetch: fetchImpl });
    const dump = await client.fetchDump("  react  ");
    expect(dump.package).toBe("react");
    expect(dump.downloads).toMatchObject({ extra: true });
    expect(dump.registry).toMatchObject({ unexpected: 1 });
    expect(timeout).toHaveBeenCalledWith(NPM_TIMEOUT_MS);
    const urls = fetchImpl.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain(
      "https://api.npmjs.org/downloads/range/last-month/react",
    );
    expect(urls).toContain("https://registry.npmjs.org/react");
    for (const call of fetchImpl.mock.calls) {
      expect(call[1]).toMatchObject({
        method: "GET",
        redirect: "error",
        headers: { Accept: "application/json" },
      });
      expect(JSON.stringify(call[1]?.headers ?? {})).not.toContain(
        "Authorization",
      );
      expect(String(call[0])).not.toContain("evil.test");
    }
    timeout.mockRestore();
  });

  it("encodes a scoped package and caches the second read", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("api.npmjs.org/downloads/")) {
        return jsonResponse(200, {
          ...DOWNLOADS,
          package: "@types/node",
        });
      }
      return jsonResponse(200, { ...REGISTRY, name: "@types/node" });
    });
    const client = createNpmClient({ fetch: fetchImpl });
    const first = await client.fetchDump("@types/node");
    const second = await client.fetchDump("@types/node");
    expect(first.package).toBe("@types/node");
    expect(second.registry).toMatchObject({ name: "@types/node" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const urls = fetchImpl.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain(
      "https://api.npmjs.org/downloads/range/last-month/%40types/node",
    );
    expect(urls).toContain("https://registry.npmjs.org/%40types%2Fnode");
  });

  it.each([401, 403, 404, 429])(
    "fails the widget on HTTP %s",
    async (status) => {
      const fetchImpl = vi.fn(async () =>
        jsonResponse(status, { error: "no" }),
      );
      const client = createNpmClient({ fetch: fetchImpl });
      await expect(client.fetchDump("react")).rejects.toMatchObject({
        name: "NpmClientError",
        outcome: "fail_widget",
        status,
      });
      expect(fetchImpl).toHaveBeenCalled();
    },
  );

  it("does not follow a redirect", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(302, "", { location: "https://evil.test/steal" }),
    );
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("react")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchImpl.mock.calls.length).toBeLessThanOrEqual(2);
    for (const call of fetchImpl.mock.calls) {
      expect(String(call[0])).not.toContain("evil.test");
      expect(call[1]).toMatchObject({ redirect: "error" });
    }
  });

  it("fails the widget when fetch rejects a redirect", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("redirect mode is set to error");
    });
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("react")).rejects.toMatchObject({
      name: "NpmClientError",
      outcome: "fail_widget",
    });
  });

  it("fails the widget when the declared body exceeds 1 MiB", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, "{}", {
        "content-length": String(NPM_MAX_BYTES + 1),
      }),
    );
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("react")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringMatching(/body too large/),
    });
  });

  it("fails the widget when the read body exceeds 1 MiB", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("x".repeat(NPM_MAX_BYTES + 1), { status: 200 }),
    );
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("react")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringMatching(/body too large/),
    });
  });

  it("fails the widget before fetch when the package name is blank or invalid", async () => {
    const fetchImpl = vi.fn();
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    await expect(client.fetchDump("React")).rejects.toThrow(/invalid package/);
    await expect(client.fetchDump("../react")).rejects.toThrow(
      /invalid package/,
    );
    expect(normalizeNpmPackageName("react")).toBe("react");
    expect(normalizeNpmPackageName("@types/node")).toBe("@types/node");
    expect(normalizeNpmPackageName("user")).toBe("user");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fails the widget on invalid json", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, "not-json"));
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchDump("react")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 200,
    });
  });

  it("fetches only the compact latest document for the metadata widget", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        name: "@types/node",
        version: "24.0.0",
        license: "MIT",
        description: "Type definitions",
      }),
    );
    const client = createNpmClient({ fetch: fetchImpl });
    await expect(client.fetchPackage("@types/node")).resolves.toMatchObject({
      package: "@types/node",
      registry: { version: "24.0.0" },
    });
    await client.fetchPackage("@types/node");
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith(
      npmLatestUrl("@types/node"),
      expect.any(Object),
    );
    expect(npmLatestUrl("@types/node")).toBe(
      "https://registry.npmjs.org/%40types%2Fnode/latest",
    );
  });
});
