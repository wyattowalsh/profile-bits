import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  assertDockerhubActionToken,
  dockerhubAuthorizationHeader,
  dockerhubRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedDockerhubUrl,
  classifyDockerhubHttp,
  createDockerhubClient,
  DOCKERHUB_MAX_BYTES,
  DockerhubClient,
  dockerhubRepositoryUrl,
  getSharedDockerhubClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const REPO = {
  namespace: "library",
  name: "nginx",
  pull_count: 0,
  star_count: 12,
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("dockerhub client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing", () => {
    expect(dockerhubRequiresAuthorization()).toBe(false);
    expect(dockerhubAuthorizationHeader()).toEqual({});
    expect(() => assertDockerhubActionToken(undefined)).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
  });

  it("GETs the pinned repository and caches the dump", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(REPO));
    const run = {};
    const client = getSharedDockerhubClient(run, {
      fetch: fetchMock,
      token: "secret",
    });
    expect(getSharedDockerhubClient(run, { fetch: vi.fn() })).toBe(client);
    expect(createDockerhubClient({ fetch: fetchMock })).not.toBe(client);
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const dump = await client.fetchDump(" Library/Nginx ");
    expect(dump).toEqual({
      name: "library/nginx",
      pullCount: 0,
      starCount: 12,
    });
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
      dockerhubRepositoryUrl("library", "nginx"),
    ]);
    expect(dockerhubRepositoryUrl("library", "nginx")).toBe(
      "https://hub.docker.com/v2/repositories/library/nginx",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret");
    timeout.mockRestore();
    await client.fetchDump("library/nginx");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails an empty repository before fetch and maps 401/403/404/429", async () => {
    const fetchMock = vi.fn();
    await expect(
      new DockerhubClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "dockerhub empty repository — fail_widget",
    });
    await expect(
      new DockerhubClient({ fetch: fetchMock }).fetchDump("nginx"),
    ).rejects.toMatchObject({ outcome: "fail_widget" });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyDockerhubHttp(status)).toBe("fail_widget");
      const failing = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new DockerhubClient({ fetch: failing }).fetchDump("library/nginx"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
      expect(failing).toHaveBeenCalledTimes(1);
    }
  });

  it("pins the host, refuses a redirect, and caps the body at 1 MiB", async () => {
    expect(() =>
      assertPinnedDockerhubUrl(
        "http://hub.docker.com/v2/repositories/library/nginx",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedDockerhubUrl(
        "https://evil.example/v2/repositories/library/nginx",
      ),
    ).toThrow(/pinned host/);
    const redirected = new DockerhubClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("library/nginx")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "dockerhub redirect — fail_widget",
    });
    await expect(
      new DockerhubClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(DOCKERHUB_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("library/nginx"),
    ).rejects.toThrow(/1 MiB/);
    const moved = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: {
            location: "https://evil.example/v2/repositories/library/nginx",
          },
        }),
    );
    await expect(
      new DockerhubClient({ fetch: moved }).fetchDump("library/nginx"),
    ).rejects.toMatchObject({ outcome: "fail_widget", status: 302 });
    expect(moved).toHaveBeenCalledTimes(1);
  });
});
