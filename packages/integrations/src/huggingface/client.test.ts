import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { huggingfaceAuthorizationHeader } from "./auth.js";
import {
  assertPinnedHuggingfaceUrl,
  classifyHuggingfaceHttp,
  HUGGINGFACE_MAX_BYTES,
  HuggingfaceClient,
  huggingfaceModelsUrl,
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

describe("huggingface client (mocked HTTP)", () => {
  it("GETs the pinned models url without Authorization", async () => {
    expect(huggingfaceAuthorizationHeader()).toEqual({});
    expect(SOURCE).toContain('redirect: "error"');
    expect(SOURCE).not.toContain("Bearer");
    expect(SOURCE).not.toContain('"fail_job"');
    const fetchMock = vi.fn(async () =>
      jsonResponse([{ id: "org/model", likes: 0, pipeline_tag: "text" }]),
    );
    const client = new HuggingfaceClient({ fetch: fetchMock, token: "secret" });
    const dump = await client.fetchDump(" org ");
    expect(dump.models[0]).toEqual({
      title: "org/model",
      likes: 0,
      meta: "text · 0 likes",
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      huggingfaceModelsUrl("org"),
    );
    expect(huggingfaceModelsUrl("org")).toBe(
      "https://huggingface.co/api/models?author=org&limit=20",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    await client.fetchDump("org");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails an empty author before fetch and maps 401/403/404/429", async () => {
    const fetchMock = vi.fn();
    await expect(
      new HuggingfaceClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyHuggingfaceHttp(status)).toBe("fail_widget");
      await expect(
        new HuggingfaceClient({
          fetch: vi.fn(async () => jsonResponse({}, status)),
        }).fetchDump("org"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
  });

  it("pins the host, refuses a redirect, and caps the body", async () => {
    expect(() =>
      assertPinnedHuggingfaceUrl(
        "http://huggingface.co/api/models?author=org&limit=20",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedHuggingfaceUrl(
        "https://evil.example/api/models?author=org&limit=20",
      ),
    ).toThrow(/pinned host/);
    await expect(
      new HuggingfaceClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("org"),
    ).rejects.toMatchObject({ message: "huggingface redirect — fail_widget" });
    await expect(
      new HuggingfaceClient({
        fetch: vi.fn(async () =>
          jsonResponse([], 200, {
            "content-length": String(HUGGINGFACE_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("org"),
    ).rejects.toThrow(/1 MiB/);
  });
});
