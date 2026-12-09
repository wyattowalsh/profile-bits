import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { hashnodeAuthorizationHeader } from "./auth.js";
import {
  assertHashnodeUrl,
  classifyHashnodeHttp,
  HASHNODE_MAX_BYTES,
  HASHNODE_QUERY,
  HashnodeClient,
  hashnodeCacheKey,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const DATA = {
  data: {
    user: {
      username: "ada",
      followersCount: 0,
      posts: { nodes: [{ title: "Hello", reactionCount: 0 }] },
    },
  },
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

describe("hashnode client (mocked HTTP)", () => {
  it("POSTs GraphQL and caches on query plus variables", async () => {
    expect(hashnodeAuthorizationHeader()).toEqual({});
    expect(SOURCE).toContain('redirect: "error"');
    expect(SOURCE).toContain("JSON.stringify");
    expect(SOURCE).not.toContain("Bearer");
    expect(SOURCE).not.toContain('"fail_job"');
    const key = hashnodeCacheKey(HASHNODE_QUERY, { username: "ada" });
    expect(JSON.parse(key)).toEqual({
      query: HASHNODE_QUERY,
      variables: { username: "ada" },
    });
    const fetchMock = vi.fn(async () => jsonResponse(DATA));
    const client = new HashnodeClient({ fetch: fetchMock, token: "secret" });
    const dump = await client.fetchDump(" ada ");
    expect(dump.followersCount).toBe(0);
    expect(dump.posts).toEqual([{ title: "Hello", meta: "0 reactions" }]);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://gql.hashnode.com",
    );
    const body = JSON.parse(String(init.body)) as {
      query: string;
      variables: { username: string };
    };
    expect(body.variables).toEqual({ username: "ada" });
    expect(
      JSON.parse(
        JSON.stringify({ query: body.query, variables: body.variables }),
      ),
    ).toEqual(JSON.parse(key));
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret");
    await client.fetchDump("ada");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails an empty user before fetch and maps 403 to fail_widget", async () => {
    const fetchMock = vi.fn();
    await expect(
      new HashnodeClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(classifyHashnodeHttp(403)).toBe("fail_widget");
    expect(classifyHttp({ status: 403 })).toBe("fail_after_backoff");
    for (const status of [401, 403, 404, 429]) {
      await expect(
        new HashnodeClient({
          fetch: vi.fn(async () => jsonResponse({}, status)),
        }).fetchDump("ada"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
    await expect(
      new HashnodeClient({
        fetch: vi.fn(async () => jsonResponse({ data: { user: null } })),
      }).fetchDump("ada"),
    ).rejects.toMatchObject({ message: "hashnode empty user — fail_widget" });
  });

  it("pins the host, refuses a redirect, and caps the body", async () => {
    expect(() => assertHashnodeUrl("http://gql.hashnode.com")).toThrow(
      /pinned/,
    );
    expect(() => assertHashnodeUrl("https://evil.example")).toThrow(
      /pinned host/,
    );
    await expect(
      new HashnodeClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("ada"),
    ).rejects.toMatchObject({ message: "hashnode redirect — fail_widget" });
    await expect(
      new HashnodeClient({
        fetch: vi.fn(async () =>
          jsonResponse({}, 200, {
            "content-length": String(HASHNODE_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("ada"),
    ).rejects.toThrow(/1 MiB/);
  });
});
