import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  LEMMY_MAX_REDIRECTS,
  LEMMY_REDIRECT,
} from "../../../core/src/catalog/lemmy.ts";
import { HTTP_MAX_REDIRECTS } from "../http/ssrf.ts";
import {
  assertLemmyActionToken,
  lemmyAuthorizationHeader,
  lemmyRequiresAuthorization,
} from "./auth.js";
import {
  assertLemmyHop,
  classifyLemmyHttp,
  createLemmyClient,
  getSharedLemmyClient,
  LEMMY_MAX_BYTES,
  LemmyClient,
  lemmyUserUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const BODY = {
  person_view: {
    person: {
      name: "dessalines",
      display_name: "Dess",
      avatar: "https://cdn.example/a.png",
    },
  },
  posts: [{ post: { id: 1, name: "Hello", published: "2026-03-01" } }],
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

const lookup = async () => [{ address: "1.1.1.1", family: 4 }];

describe("lemmy client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and uses the SSRF gate", () => {
    expect(LEMMY_MAX_REDIRECTS).toBe(HTTP_MAX_REDIRECTS);
    expect(lemmyRequiresAuthorization()).toBe(false);
    expect(lemmyAuthorizationHeader()).toEqual({});
    expect(() => assertLemmyActionToken("   ")).not.toThrow();
    expect(LEMMY_REDIRECT).toBe("manual");
    expect(CLIENT_SOURCE).toContain("redirect: LEMMY_REDIRECT");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toContain("../http/client.ts");
  });

  it("shares one client and GETs /api/v3/user", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(BODY));
    const run = {};
    const first = getSharedLemmyClient(run, { fetch: fetchMock, lookup });
    expect(getSharedLemmyClient(run, { fetch: vi.fn(), lookup })).toBe(first);
    expect(createLemmyClient({ fetch: fetchMock, lookup })).not.toBe(first);
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const dump = await first.fetchDump(" dessalines ", "Lemmy.ml");
    expect(dump.profile).toEqual({
      name: "Dess",
      handle: "dessalines",
      avatar: "https://cdn.example/a.png",
    });
    expect(dump.posts).toEqual([{ label: "Hello", time: "2026-03-01" }]);
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
      lemmyUserUrl("lemmy.ml", "dessalines"),
    ]);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("manual");
    expect(init.method).toBe("GET");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(timeout).toHaveBeenCalledWith(10_000);
    timeout.mockRestore();
    await first.fetchDump("dessalines", "lemmy.ml");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails an empty identity before fetch and maps 401/403/404/429", async () => {
    const fetchMock = vi.fn();
    const client = new LemmyClient({ fetch: fetchMock, lookup });
    await expect(client.fetchDump(" ", "lemmy.ml")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyLemmyHttp(status)).toBe("fail_widget");
      const failing = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new LemmyClient({ fetch: failing, lookup }).fetchDump(
          "dessalines",
          "lemmy.ml",
        ),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
  });

  it("rejects a private host, an http url, and a body over 1 MiB", async () => {
    const fetchMock = vi.fn();
    await expect(
      new LemmyClient({
        fetch: fetchMock,
        lookup: async () => [{ address: "10.1.1.1", family: 4 }],
      }).fetchDump("ada", "social.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "lemmy private host — fail_widget",
    });
    expect(() =>
      assertLemmyHop("http://lemmy.ml/api/v3/user?username=ada"),
    ).toThrow(/https only/);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(
      new LemmyClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(LEMMY_MAX_BYTES + 1),
          }),
        ),
        lookup,
      }).fetchDump("ada", "lemmy.ml"),
    ).rejects.toThrow(/1 MiB/);
  });
});
