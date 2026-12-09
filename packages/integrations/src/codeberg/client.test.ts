import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  codebergAuthorizationHeader,
  codebergRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedCodebergUrl,
  CODEBERG_MAX_BYTES,
  CodebergClient,
  classifyCodebergHttp,
  codebergReposUrl,
  codebergUserUrl,
  redactCodebergToken,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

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

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

const USER = { login: "ada", starred_repos_count: 0 };
const REPOS = [{ name: "repo", stars_count: 0 }];

describe("codeberg client (mocked HTTP)", () => {
  it("still fetches when the token is missing and sends Bearer when it is present", async () => {
    expect(codebergRequiresAuthorization()).toBe(false);
    expect(codebergAuthorizationHeader(undefined)).toEqual({});
    expect(codebergAuthorizationHeader("  ")).toEqual({});
    expect(codebergAuthorizationHeader("sekret")).toEqual({
      Authorization: "Bearer sekret",
    });
    expect(SOURCE).toContain('redirect: "error"');
    expect(SOURCE).not.toContain('"fail_job"');
    const missing = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/repos?limit=6")) return jsonResponse(REPOS);
      return jsonResponse(USER);
    });
    const open = new CodebergClient({ fetch: missing });
    const dump = await open.fetchDump(" ada ");
    expect(dump).toEqual({
      login: "ada",
      stars: 0,
      repos: [{ title: "repo", meta: "0 stars", stars: 0 }],
    });
    expect(missing.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      codebergUserUrl("ada"),
      codebergReposUrl("ada"),
    ]);
    expect(
      (missing.mock.calls[0]?.[1] as RequestInit | undefined)?.redirect,
    ).toBe("error");
    const missingHeaders = new Headers(
      (missing.mock.calls[0]?.[1] as RequestInit | undefined)?.headers,
    );
    expect(missingHeaders.get("Authorization")).toBeNull();

    const authed = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/repos?limit=6")) return jsonResponse([]);
      return jsonResponse(USER);
    });
    await new CodebergClient({
      fetch: authed,
      token: "super-secret",
    }).fetchDump("ada");
    const authedHeaders = new Headers(
      (authed.mock.calls[0]?.[1] as RequestInit | undefined)?.headers,
    );
    expect(authedHeaders.get("Authorization")).toBe("Bearer super-secret");
    expect(redactCodebergToken("saw super-secret", "super-secret")).toBe(
      "saw [redacted]",
    );
  });

  it("fails an empty user before fetch and maps 401/403/404/429", async () => {
    const fetchMock = vi.fn();
    await expect(
      new CodebergClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyCodebergHttp(status)).toBe("fail_widget");
      await expect(
        new CodebergClient({
          fetch: vi.fn(async () => jsonResponse({}, status)),
          token: "super-secret",
        }).fetchDump("ada"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
  });

  it("pins the host, refuses a redirect, and caps the body", async () => {
    expect(() =>
      assertPinnedCodebergUrl("http://codeberg.org/api/v1/users/ada"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedCodebergUrl("https://evil.example/api/v1/users/ada"),
    ).toThrow(/pinned host/);
    await expect(
      new CodebergClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect super-secret");
        }),
        token: "super-secret",
      }).fetchDump("ada"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeberg redirect — fail_widget",
    });
    await expect(
      new CodebergClient({
        fetch: vi.fn(async () =>
          jsonResponse({}, 200, {
            "content-length": String(CODEBERG_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("ada"),
    ).rejects.toThrow(/1 MiB/);
  });
});
