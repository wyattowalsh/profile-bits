import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  GITLAB_MAX_BYTES,
  GITLAB_TIMEOUT_MS,
} from "../../../core/src/catalog/gitlab.ts";
import type { HttpLookup } from "../http/ssrf.ts";
import { assertGitlabActionToken, gitlabPrivateTokenHeader } from "./auth.js";
import {
  assertNotRestLanguages,
  classifyGitlabHttp,
  createGitlabClient,
  GITLAB_USER_AGENT,
  GitlabClient,
  getSharedGitlabClient,
  gitlabUsersUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const publicLookup: HttpLookup = async () => [
  { address: "1.1.1.1", family: 4 },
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

const USERS = [{ id: 7, username: "gitlab-org", name: "GitLab" }];
const PROJECTS = [{ id: 3, name: "API", star_count: 0 }];
const EVENTS = [{ created_at: "2026-03-15T12:00:00.000Z" }];

function router(
  users: unknown = USERS,
  projects: unknown = PROJECTS,
  events: unknown = EVENTS,
  status = 200,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/projects")) {
      return jsonResponse(projects, status);
    }
    if (url.includes("/events")) {
      return jsonResponse(events, status);
    }
    return jsonResponse(users, status);
  });
}

describe("gitlab client (mocked HTTP)", () => {
  it("still fetches when the token is missing and never sends Authorization", () => {
    expect(GITLAB_TIMEOUT_MS).toBe(10_000);
    expect(GITLAB_MAX_BYTES).toBe(1_048_576);
    expect(GITLAB_USER_AGENT).toBe("profile-bits");
    expect(() => assertGitlabActionToken(undefined)).not.toThrow();
    expect(() => assertGitlabActionToken("")).not.toThrow();
    expect(gitlabPrivateTokenHeader(undefined)).toEqual({});
    expect(gitlabPrivateTokenHeader("secret")).toEqual({
      "PRIVATE-TOKEN": "secret",
    });
    expect("Authorization" in gitlabPrivateTokenHeader("secret")).toBe(false);
    expect(CLIENT_SOURCE).toContain("redirect: GITLAB_REDIRECT");
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("GITLAB_MAX_BYTES");
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(
      () =>
        new GitlabClient({
          token: "",
          fetch: vi.fn(),
          lookup: publicLookup,
        }),
    ).not.toThrow();
  });

  it("rejects a private host and an http URL before fetch", async () => {
    const fetchMock = vi.fn();
    const literal = new GitlabClient({
      host: "127.0.0.1",
      fetch: fetchMock,
      lookup: publicLookup,
    });
    await expect(literal.fetchDump("gitlab-org")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(() => gitlabUsersUrl("127.0.0.1", "gitlab-org")).toThrow();
    expect(
      () =>
        new GitlabClient({
          host: "http://gitlab.com",
          fetch: fetchMock,
          lookup: publicLookup,
        }),
    ).toThrow(/fail_widget/);
    const lookedUp = new GitlabClient({
      fetch: fetchMock,
      lookup: async () => [{ address: "10.1.1.1", family: 4 }],
    });
    await expect(lookedUp.fetchDump("gitlab-org")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("blocked address"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("GETs users, projects, and events and sends PRIVATE-TOKEN when present", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new GitlabClient({
      token: "secret-token",
      host: "GitLab.com",
      fetch: fetchMock,
      lookup: publicLookup,
    });
    let dump: Awaited<ReturnType<GitlabClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" gitlab-org ");
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.user).toEqual({
      id: 7,
      username: "gitlab-org",
    });
    expect(dump.projects).toEqual([{ name: "API", starCount: 0 }]);
    expect(dump.events).toEqual([{ createdAt: "2026-03-15T12:00:00.000Z" }]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls[0]).toBe(gitlabUsersUrl("gitlab.com", "gitlab-org"));
    expect(urls[1]).toContain("/api/v4/users/7/projects");
    expect(urls[2]).toContain("/api/v4/users/7/events");
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("manual");
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers["PRIVATE-TOKEN"]).toBe("secret-token");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).toContain("secret-token");
    await client.fetchDump("gitlab-org");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("omits PRIVATE-TOKEN when the token is missing", async () => {
    const fetchMock = router();
    const client = new GitlabClient({
      fetch: fetchMock,
      lookup: publicLookup,
    });
    await client.fetchDump("gitlab-org");
    const headers = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect((headers.headers as Record<string, string>)["PRIVATE-TOKEN"]).toBe(
      undefined,
    );
  });

  it("drops PRIVATE-TOKEN on a cross-origin redirect and caps hops", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.startsWith("https://gitlab.com/")) {
        return new Response(null, {
          status: 302,
          headers: {
            location: "https://example.com/api/v4/users?username=gitlab-org",
          },
        });
      }
      return jsonResponse(USERS);
    });
    const client = new GitlabClient({
      token: "secret-token",
      fetch: fetchMock,
      lookup: publicLookup,
    });
    await client.fetchDump("gitlab-org");
    const second = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(requestUrl(fetchMock.mock.calls[1]?.[0])).toContain("example.com");
    expect(
      (second.headers as Record<string, string>)["PRIVATE-TOKEN"],
    ).toBeUndefined();

    const loop = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: {
            location: "https://gitlab.com/api/v4/users?username=gitlab-org",
          },
        }),
    );
    const hopping = new GitlabClient({
      fetch: loop,
      lookup: publicLookup,
    });
    await expect(hopping.fetchDump("gitlab-org")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "gitlab too many redirects — fail_widget",
    });
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new GitlabClient({
      fetch: fetchMock,
      lookup: publicLookup,
    });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "gitlab empty user — fail_widget",
    });
    await expect(client.fetchDump("has space")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    const empty = new GitlabClient({
      fetch: vi.fn(async () => jsonResponse([])),
      lookup: publicLookup,
    });
    await expect(empty.fetchDump("gitlab-org")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "gitlab empty user — fail_widget",
    });
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyGitlabHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = router({ message: "no" }, undefined, undefined, status);
      const client = new GitlabClient({
        fetch: fetchMock,
        lookup: publicLookup,
      });
      await expect(client.fetchDump("gitlab-org")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("refuses a body over 1 MiB and shares one client per run", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(USERS, 200, {
        "content-length": String(GITLAB_MAX_BYTES + 1),
      }),
    );
    const client = new GitlabClient({
      fetch: fetchMock,
      lookup: publicLookup,
    });
    await expect(client.fetchDump("gitlab-org")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "gitlab body exceeds 1 MiB — fail_widget",
    });
    const run = {};
    const sharedFetch = router();
    const first = getSharedGitlabClient(run, {
      fetch: sharedFetch,
      lookup: publicLookup,
    });
    const second = getSharedGitlabClient(run, {
      fetch: vi.fn(),
      lookup: publicLookup,
    });
    expect(first).toBe(second);
    expect(
      createGitlabClient({ fetch: sharedFetch, lookup: publicLookup }),
    ).not.toBe(first);
    expect(() =>
      assertNotRestLanguages("https://gitlab.com/repos/acme/widgets/languages"),
    ).toThrow(/languages/);
  });
});
