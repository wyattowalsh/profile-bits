import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  PYPI_FAIL_WIDGET_STATUSES,
  PYPI_MAX_BYTES,
  PYPI_TIMEOUT_MS,
} from "../../../core/src/catalog/pypi.ts";
import { pypiAuthorizationHeader, pypiRequiresAuthorization } from "./auth.js";
import {
  assertPinnedPypiUrl,
  classifyPypiHttp,
  createPypiClient,
  getSharedPypiClient,
  PYPI_USER_AGENT,
  PypiClientError,
  pypiProjectJsonUrl,
  pypiRecentUrl,
} from "./client.js";
import { parsePypiDump } from "./payload.js";

const RECENT = {
  data: { last_day: 10, last_week: 0, last_month: 80 },
  package: "requests",
  type: "recent_downloads",
  unexpected: true,
};

const PROJECT = {
  info: {
    name: "requests",
    version: "2.32.3",
    summary: "Python HTTP for Humans.",
    license: "Apache-2.0",
    requires_python: ">=3.8",
    yanked: false,
  },
  urls: [],
  unexpected: 1,
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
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

function okFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.startsWith("https://pypistats.org/api/packages/")) {
      return jsonResponse(RECENT);
    }
    if (url.startsWith("https://pypi.org/pypi/")) {
      return jsonResponse(PROJECT);
    }
    throw new Error(`unexpected ${url}`);
  });
}

describe("pypi client", () => {
  it("keeps auth none and omits Authorization", () => {
    expect(pypiRequiresAuthorization()).toBe(false);
    expect(pypiAuthorizationHeader()).toEqual({});
    expect("Authorization" in pypiAuthorizationHeader()).toBe(false);
    expect(PYPI_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("GETs recent downloads and the project JSON without Authorization", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = okFetch();
    const client = createPypiClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" requests ");
    expect(dump.package).toBe("requests");
    expect(dump.recent).toEqual(RECENT);
    expect(dump.project).toEqual(PROJECT);
    expect(
      parsePypiDump({
        packageName: dump.package,
        recent: dump.recent,
        project: dump.project,
      }),
    ).toEqual(dump);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const calls = fetchMock.mock.calls.map(
      (call) => call as [string, RequestInit],
    );
    const urls = calls.map(([url]) => url).sort();
    expect(urls).toEqual([
      "https://pypi.org/pypi/requests/json",
      "https://pypistats.org/api/packages/requests/recent",
    ]);
    expect(urls[0]).toBe(pypiProjectJsonUrl("requests"));
    expect(urls[1]).toBe(pypiRecentUrl("requests"));
    for (const [, init] of calls) {
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(timeout).toHaveBeenCalledWith(PYPI_TIMEOUT_MS);
    expect(PYPI_TIMEOUT_MS).toBe(10_000);
    expect(PYPI_USER_AGENT).toBe("profile-bits");
    timeout.mockRestore();
  });

  it("keeps a dotted project name in both paths", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("pypistats.org")) {
        return jsonResponse({
          ...RECENT,
          package: "zope.interface",
        });
      }
      return jsonResponse({
        ...PROJECT,
        info: { ...PROJECT.info, name: "zope.interface" },
      });
    });
    const client = createPypiClient({ fetch: fetchMock });
    const dump = await client.fetchDump("zope.interface");
    expect(dump.package).toBe("zope.interface");
    const urls = fetchMock.mock.calls.map((call) => String(call[0])).sort();
    expect(urls).toEqual([
      "https://pypi.org/pypi/zope.interface/json",
      "https://pypistats.org/api/packages/zope.interface/recent",
    ]);
  });

  it("shares one client and does not refetch a cached project", async () => {
    const fetchMock = okFetch();
    const run = {};
    const first = getSharedPypiClient(run, { fetch: fetchMock });
    const second = getSharedPypiClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    await first.fetchDump("requests");
    await first.fetchDump("requests");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not send HTTP for an empty or invalid package", async () => {
    const fetchMock = vi.fn();
    const client = createPypiClient({ fetch: fetchMock });
    for (const project of ["", "   "]) {
      await expect(client.fetchDump(project)).rejects.toMatchObject({
        name: "PypiClientError",
        outcome: "fail_widget",
        message: "pypi missing package — fail_widget",
      });
    }
    for (const project of [
      "https://evil.example/pwn",
      "requests/requests",
      "../admin",
      "a/b",
      "name:port",
      "has space",
      ".requests",
      "requests.",
      "@scope/name",
      "a".repeat(215),
    ]) {
      await expect(client.fetchDump(project)).rejects.toMatchObject({
        name: "PypiClientError",
        outcome: "fail_widget",
        message: "pypi invalid package — fail_widget",
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "fails the widget on HTTP %s",
    async (status) => {
      expect(classifyPypiHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ message: "no" }, status),
      );
      const client = createPypiClient({ fetch: fetchMock });
      await expect(client.fetchDump("requests")).rejects.toMatchObject({
        name: "PypiClientError",
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("fails the widget on a redirect response and does not follow it", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("evil.example")) {
        return jsonResponse(RECENT);
      }
      if (url.includes("pypistats.org")) {
        return new Response(null, {
          status: 302,
          headers: {
            location: "https://evil.example/api/packages/requests/recent",
          },
        });
      }
      return jsonResponse(PROJECT);
    });
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchDump("requests")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(classifyPypiHttp(302)).toBe("fail_widget");
    const urls = fetchMock.mock.calls.map((call) =>
      requestUrl(call[0] as string),
    );
    expect(urls.some((url) => url.includes("evil.example"))).toBe(false);
  });

  it("fails the widget when fetch throws on redirect", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("unexpected redirect");
    });
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchDump("requests")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "pypi redirect — fail_widget",
    });
  });

  it("fails the widget on abort timeout", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      );
    });
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchDump("requests")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "pypi timeout — fail_widget",
    });
  });

  it("fails the widget when content-length exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "content-length": String(PYPI_MAX_BYTES + 1) },
        }),
    );
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchDump("requests")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "pypi body exceeds 1 MiB — fail_widget",
    });
    expect(PYPI_MAX_BYTES).toBe(1_048_576);
  });

  it("fails the widget when the body exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(async () => {
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(PYPI_MAX_BYTES + 1));
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchDump("requests")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "pypi body exceeds 1 MiB — fail_widget",
    });
  });

  it("fails the widget on invalid json and a body without a project name", async () => {
    const badJson = vi.fn(async () => new Response("nope", { status: 200 }));
    await expect(
      createPypiClient({ fetch: badJson }).fetchDump("requests"),
    ).rejects.toBeInstanceOf(PypiClientError);
    const missing = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("pypistats.org")) {
        return jsonResponse(RECENT);
      }
      return jsonResponse({ info: { summary: "no name" }, user: "requests" });
    });
    await expect(
      createPypiClient({ fetch: missing }).fetchDump("requests"),
    ).rejects.toMatchObject({ message: "pypi invalid dump — fail_widget" });
    expect(
      parsePypiDump({ packageName: "requests", recent: [], project: {} }),
    ).toBeNull();
  });

  it("projects a complete info member across chunks and cancels before downloading releases", async () => {
    const summary = 'Nested [] and braces {} in a string with \\" and café';
    const payload = new TextEncoder().encode(
      `{"last_serial":1,"info":${JSON.stringify({ name: "numpy", summary, nested: [{ version: "1" }] })},"releases":`,
    );
    const start = payload.indexOf(0xc3) + 1;
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(payload.slice(0, start));
        controller.enqueue(payload.slice(start));
      },
      cancel,
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(stream, {
          headers: { "content-length": String(PYPI_MAX_BYTES * 2) },
        }),
    );
    const client = createPypiClient({ fetch: fetchMock });
    await expect(client.fetchProject("numpy")).resolves.toEqual({
      package: "numpy",
      project: { info: { name: "numpy", summary, nested: [{ version: "1" }] } },
    });
    await client.fetchProject("numpy");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      pypiProjectJsonUrl("numpy"),
      expect.any(Object),
    );
    expect(cancel).toHaveBeenCalledOnce();
    expect(stream.locked).toBe(false);
  });

  it.each([
    '{"info":{"name": "requests"}',
    '{"info":{"name": "requests"}oops}',
    '{"info":{"name": "requests"}}trailing',
    '{"info":{"name": 1}}',
    '{"releases":{}}',
  ])("rejects malformed or absent project info in %s", async (body) => {
    const client = createPypiClient({ fetch: async () => new Response(body) });
    await expect(client.fetchProject("requests")).rejects.toBeInstanceOf(
      PypiClientError,
    );
  });

  it("caps decoded reads before an oversized info object completes", async () => {
    const client = createPypiClient({
      fetch: async () =>
        new Response(
          `{"info":{"name":"numpy","description":"${"x".repeat(PYPI_MAX_BYTES)}"}}`,
        ),
    });
    await expect(client.fetchProject("numpy")).rejects.toThrow(
      /body exceeds 1 MiB/,
    );
  });

  it("cancels a pending projection on the run signal", async () => {
    const cancel = vi.fn();
    const signal = new AbortController();
    const fetchMock = vi.fn(
      async () => new Response(new ReadableStream({ cancel })),
    );
    const pending = createPypiClient({ fetch: fetchMock }).fetchProject(
      "numpy",
      signal.signal,
    );
    const rejected = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    signal.abort();
    await rejected;
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("rejects urls that are not the pinned PyPI paths", () => {
    expect(() =>
      assertPinnedPypiUrl("http://pypi.org/pypi/requests/json"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedPypiUrl("https://evil.example/pypi/requests/json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedPypiUrl("https://user:pass@pypi.org/pypi/requests/json"),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedPypiUrl("https://pypi.org:8443/pypi/requests/json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedPypiUrl(
        "https://pypistats.org/api/packages/requests/recent/extra",
      ),
    ).toThrow(/pinned path/);
    expect(() =>
      assertPinnedPypiUrl("https://pypi.org/pypi/requests/json?x=1"),
    ).toThrow(/pinned url/);
    expect(
      assertPinnedPypiUrl("https://pypi.org/pypi/requests/json").pathname,
    ).toBe("/pypi/requests/json");
    expect(
      assertPinnedPypiUrl("https://pypistats.org/api/packages/requests/recent")
        .pathname,
    ).toBe("/api/packages/requests/recent");
  });
});
