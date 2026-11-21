import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  ORCID_MAX_BYTES,
  ORCID_TIMEOUT_MS,
} from "../../../core/src/catalog/orcid.ts";
import {
  assertOrcidActionToken,
  orcidAuthorizationHeader,
  orcidRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedOrcidUrl,
  classifyOrcidHttp,
  createOrcidClient,
  getSharedOrcidClient,
  OrcidClient,
  orcidRecordUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RECORD = {
  "orcid-identifier": { path: "0000-0002-1825-0097" },
  person: {
    name: {
      "given-names": { value: "Josiah" },
      "family-name": { value: "Carberry" },
      "credit-name": { value: "Josiah Carberry" },
    },
  },
  "activities-summary": {
    works: {
      group: {
        "work-summary": {
          title: { title: { value: "A system" } },
          type: "journal-article",
          "publication-date": { year: { value: "2012" } },
          extra: true,
        },
      },
    },
  },
  extra: true,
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

describe("orcid client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and sends Accept json", () => {
    expect(ORCID_TIMEOUT_MS).toBe(10_000);
    expect(ORCID_MAX_BYTES).toBe(1_048_576);
    expect(orcidRequiresAuthorization()).toBe(false);
    expect(orcidAuthorizationHeader()).toEqual({});
    expect(() => assertOrcidActionToken(undefined)).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).toContain("Accept: ORCID_ACCEPT");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = vi.fn(async () => jsonResponse(RECORD));
    const first = getSharedOrcidClient(run, { fetch: fetchMock });
    expect(getSharedOrcidClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createOrcidClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the public record and accepts an ORCID URL", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(RECORD));
    const client = new OrcidClient({ token: "secret-token", fetch: fetchMock });
    const dump = await client.fetchDump(
      " https://orcid.org/0000-0002-1825-0097 ",
    );
    expect(dump.person).toEqual({
      orcid: "0000-0002-1825-0097",
      name: "Josiah Carberry",
    });
    expect(dump.works).toEqual([
      { title: "A system", year: "2012", type: "journal-article" },
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      orcidRecordUrl("0000-0002-1825-0097"),
    );
    expect(orcidRecordUrl("0000-0002-1825-0097")).toBe(
      "https://pub.orcid.org/v3.0/0000-0002-1825-0097",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Accept).toBe(
      "application/json",
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("0000-0002-1825-0097");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("omits works when the record has no works key", async () => {
    const client = new OrcidClient({
      fetch: vi.fn(async () =>
        jsonResponse({
          "orcid-identifier": { path: "0000-0002-1825-0097" },
          person: { name: { "credit-name": { value: "Ada" } } },
        }),
      ),
    });
    const dump = await client.fetchDump("0000-0002-1825-0097");
    expect(dump.works).toBeUndefined();
    expect(dump.person.name).toBe("Ada");
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new OrcidClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      message: "orcid empty id — fail_widget",
    });
    await expect(client.fetchDump("not-an-orcid")).rejects.toMatchObject({
      message: "orcid invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyOrcidHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new OrcidClient({
        fetch: vi.fn(async () => jsonResponse({}, status)),
      });
      await expect(
        client.fetchDump("0000-0002-1825-0097"),
      ).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("maps a record without an iD and invalid json to fail_widget", async () => {
    const empty = new OrcidClient({
      fetch: vi.fn(async () => jsonResponse({ person: {} })),
    });
    await expect(empty.fetchDump("0000-0002-1825-0097")).rejects.toMatchObject({
      message: "orcid empty id — fail_widget",
    });
    const invalid = new OrcidClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("0000-0002-1825-0097")).rejects.toThrow(
      /invalid json/,
    );
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    const oversized = new OrcidClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(ORCID_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("0000-0002-1825-0097")).rejects.toThrow(
      /1 MiB/,
    );
    const redirected = new OrcidClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(
      redirected.fetchDump("0000-0002-1825-0097"),
    ).rejects.toMatchObject({
      message: "orcid redirect — fail_widget",
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/v3.0/x" },
        }),
    );
    const client = new OrcidClient({ fetch: fetchMock });
    await expect(client.fetchDump("0000-0002-1825-0097")).rejects.toMatchObject(
      {
        status: 302,
      },
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https://pub.orcid.org", () => {
    expect(() =>
      assertPinnedOrcidUrl("http://pub.orcid.org/v3.0/0000-0002-1825-0097"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedOrcidUrl("https://orcid.org/v3.0/0000-0002-1825-0097"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedOrcidUrl(
        "https://pub.orcid.org/v3.0/0000-0002-1825-0097?format=xml",
      ),
    ).toThrow(/pinned query/);
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
