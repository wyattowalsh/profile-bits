import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
  themeMembersFor,
} from "@profile-bits/core";
import {
  type CodingPayload,
  selectCodingPayload,
  type WakatimeClient,
  WakatimeClientError,
  WakatimeStatsEnvelopeSchema,
} from "@profile-bits/integrations";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCodingCard } from "../../plugins/src/wakatime/widgets/coding/render.ts";
import { toCodingViewModel } from "../../plugins/src/wakatime/widgets/coding/view-model.ts";
import {
  runEngine,
  type WidgetRenderRequest,
  type WriteWidgetFiles,
} from "./engine.ts";
import {
  createWakatimeRenderWidget,
  UnhandledWakatimeWidgetError,
} from "./render-wakatime.ts";

vi.mock("../../plugins/src/wakatime/widgets/coding/render.ts", { spy: true });

const TOKEN = "ghs_test_token";

const WAKATIME_YAML = `version: 1
format: svg
plugins:
  wakatime: {}
`;

const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

const fixturesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../integrations/src/wakatime/fixtures",
);

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8")) as unknown;
}

function payloadFromFixture(name: string): CodingPayload {
  const envelope = WakatimeStatsEnvelopeSchema.parse(loadFixture(name));
  return selectCodingPayload(envelope.data, ["languages", "editors"], 8);
}

function codingRequest(): WidgetRenderRequest {
  const config = parseConfig({ yaml: WAKATIME_YAML });
  const options = config.plugins.wakatime?.widgets?.coding;
  if (options === undefined) {
    throw new Error("expected coding widget options");
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: TOKEN,
    output_action: "none",
  });
  const theme = themeMembersFor(config)[0]?.theme;
  if (theme === undefined) {
    throw new Error("expected a resolved widget theme");
  }
  return {
    id: "coding",
    options: options as WidgetRenderRequest["options"],
    config,
    inputs,
    capabilities: PUBLIC_CAPABILITIES,
    theme,
  };
}

function fakeClient(fetchStats: WakatimeClient["fetchStats"]): WakatimeClient {
  return { fetchStats };
}

function assertCardSvg(svg: string): void {
  expect(svg).toMatch(/<svg\b[^>]*\bwidth="480"/);
  expect(svg).toMatch(/<svg\b[^>]*\bheight="160"/);
  expect(svg).toMatch(/<svg\b[^>]*\bviewBox="0 0 480 160"/);
}

function rasterBytes(contents: string | Uint8Array | undefined): Buffer {
  if (typeof contents === "string" || contents === undefined) {
    throw new Error("expected binary card contents");
  }
  return Buffer.from(contents);
}

const WAKATIME_FAIL_WIDGET_LINE = "wakatime coding fail_widget";

function capturedWrites(spy: {
  mock: { calls: readonly unknown[][] };
}): string {
  return spy.mock.calls.map((args) => String(args[0] ?? "")).join("");
}

describe("createWakatimeRenderWidget", () => {
  afterEach(() => {
    vi.mocked(buildCodingCard).mockClear();
    vi.unstubAllEnvs();
  });

  it("renders last_7_days from a fake fetchStats as a 480×160 svg", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = payloadFromFixture("last_7_days.json");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => payload);
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });

    const result = await render(codingRequest());

    expect(result.id).toBe("coding");
    expect(result.outcome).toBe("render");
    expect(result.files).toHaveLength(1);
    expect(result.files?.[0]?.path).toBe("wakatime.svg");
    expect(typeof result.files?.[0]?.contents).toBe("string");
    assertCardSvg(String(result.files?.[0]?.contents));
    expect(fetchStats).toHaveBeenCalledWith({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(vi.mocked(buildCodingCard)).toHaveBeenCalledOnce();
    fetchSpy.mockRestore();
  });

  it("writes an empty-state card when fetchStats returns empty.json", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = payloadFromFixture("empty.json");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => payload);
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });

    const result = await render(codingRequest());

    const model = toCodingViewModel(payload, ["languages", "editors"], 8);
    expect(model.empty).toBe(true);
    expect(model.totalText).toBe("No coding data");
    expect(result.id).toBe("coding");
    expect(result.outcome).toBe("render");
    expect(result.files).toHaveLength(1);
    expect(result.files?.[0]?.path).toBe("wakatime.svg");
    expect(typeof result.files?.[0]?.contents).toBe("string");
    const contents = String(result.files?.[0]?.contents);
    assertCardSvg(contents);
    expect(contents).not.toMatch(/<text[\s>]/i);
    expect(vi.mocked(buildCodingCard)).toHaveBeenCalledWith(
      expect.objectContaining({
        payload,
        include: ["languages", "editors"],
        limit: 8,
      }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it.each(["coding", "editors", "projects", "os", "langs"] as const)(
    "encodes %s as PNG with the configured filename",
    async (id) => {
      const payload = WakatimeStatsEnvelopeSchema.parse(
        loadFixture("last_7_days.json"),
      ).data;
      const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(
        async () => payload,
      );
      const render = createWakatimeRenderWidget({
        client: fakeClient(fetchStats),
      });
      const config = parseConfig({
        yaml: `version: 1
format: png
plugins:
  wakatime:
    widgets:
      ${id}: { filename: custom-card }
`,
      });
      const options = config.plugins.wakatime?.widgets?.[id];
      if (options === undefined)
        throw new Error(`expected ${id} widget options`);

      const result = await render({ ...codingRequest(), id, options, config });

      expect(result.outcome).toBe("render");
      expect(result.files?.[0]?.path).toBe("custom-card.png");
      const bytes = rasterBytes(result.files?.[0]?.contents);
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16)).toBe(480);
      expect(bytes.readUInt32BE(20)).toBe(160);
      expect(fetchStats).toHaveBeenCalledOnce();
    },
  );

  it("uses `.png` for APNG output", async () => {
    const render = createWakatimeRenderWidget({
      client: fakeClient(async () => payloadFromFixture("last_7_days.json")),
    });
    const request = codingRequest();
    const result = await render({
      ...request,
      config: { ...request.config, format: "apng" },
    });
    expect(result.outcome).toBe("render");
    const file = result.files?.[0];
    expect(file?.path).toBe("wakatime.png");
    expect(rasterBytes(file?.contents).includes("acTL")).toBe(true);
  });

  it("honors an explicit still WebP override on an animated card", async () => {
    const render = createWakatimeRenderWidget({
      client: fakeClient(async () => payloadFromFixture("last_7_days.json")),
    });
    const request = codingRequest();
    const config = {
      ...request.config,
      format: "webp" as const,
      animated: true,
    };
    for (const animated of [undefined, false]) {
      const inputs = { ...request.inputs, animated };
      const result = await render({ ...request, config, inputs });
      expect(result.outcome).toBe("render");
      const file = result.files?.[0];
      expect(file?.path).toBe("wakatime.webp");
      const bytes = rasterBytes(file?.contents);
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      expect(bytes.includes("ANIM")).toBe(animated !== false);
    }
  });

  it("writes distinct PNG files for both members of the configured theme pair", async () => {
    const request = codingRequest();
    const config = parseConfig({
      yaml: `version: 1
format: png
theme: catppuccin-mocha
output_pair: true
plugins:
  wakatime:
    widgets:
      coding: { filename: paired-card }
`,
    });
    const inputs = { ...request.inputs, wakatime_token: "fixture-only" };
    const renderWidget = createWakatimeRenderWidget({
      client: fakeClient(async () => payloadFromFixture("last_7_days.json")),
    });
    const writeFiles = vi.fn<WriteWidgetFiles>((files) =>
      files.map((file) => file.path),
    );

    const result = await runEngine(
      { config, inputs },
      { renderWidget, writeFiles },
    );

    expect(result.files).toEqual([
      "profile-bits/paired-card.png",
      "profile-bits/paired-card-dark.png",
    ]);
    expect(writeFiles).toHaveBeenCalledOnce();
    const pair = writeFiles.mock.calls[0]?.[0] ?? [];
    expect(pair).toHaveLength(2);
    const encodings = pair.map(({ contents }) => rasterBytes(contents));
    for (const bytes of encodings) {
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    }
    expect(encodings[0]).not.toEqual(encodings[1]);
  });

  it("maps 404 WakatimeClientError fail_widget to no files", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw new WakatimeClientError("fail_widget", "stats not found", 404);
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });
    const request = codingRequest();
    const stderr = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    const result = await render(request);
    const logged = capturedWrites(stderr);

    expect(result).toEqual({ id: "coding", outcome: "fail_widget" });
    expect(result.files).toBeUndefined();
    expect(result).not.toHaveProperty("code");
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(logged).toBe(`${WAKATIME_FAIL_WIDGET_LINE}\n`);
    expect(logged).not.toContain("code=");
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    stderr.mockRestore();
    fetchSpy.mockRestore();
  });

  it("emits ::warning:: for 404 fail_widget when GITHUB_ACTIONS is true", async () => {
    vi.stubEnv("GITHUB_ACTIONS", "true");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw new WakatimeClientError("fail_widget", "stats not found", 404);
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });
    const stdout = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const stderr = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    const result = await render(codingRequest());
    const stdoutLog = capturedWrites(stdout);
    const stderrLog = capturedWrites(stderr);
    const haystack = `${stdoutLog}${stderrLog}`;

    expect(result).toEqual({ id: "coding", outcome: "fail_widget" });
    expect(result.files).toBeUndefined();
    expect(result).not.toHaveProperty("code");
    expect(stdoutLog).toContain(`::warning::${WAKATIME_FAIL_WIDGET_LINE}\n`);
    expect(stdoutLog).toContain("::group::wakatime coding\n");
    expect(stdoutLog).toContain(`${WAKATIME_FAIL_WIDGET_LINE}\n`);
    expect(stdoutLog).toContain("::endgroup::\n");
    expect(stdoutLog.match(/::warning::/g)).toHaveLength(1);
    expect(stdoutLog.match(/::group::/g)).toHaveLength(1);
    expect(stdoutLog).not.toContain("::error::");
    expect(stderrLog).toContain(`${WAKATIME_FAIL_WIDGET_LINE}\n`);
    expect(haystack).not.toContain(TOKEN);
    expect(haystack).not.toContain("code=");
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    stdout.mockRestore();
    stderr.mockRestore();
    fetchSpy.mockRestore();
  });

  it("maps 401 WakatimeClientError fail_run to no files", async () => {
    vi.stubEnv("GITHUB_ACTIONS", "true");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw new WakatimeClientError("fail_run", `unauthorized ${TOKEN}`, 401);
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });
    const stdout = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const stderr = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    const result = await render(codingRequest());
    const haystack = `${capturedWrites(stdout)}${capturedWrites(stderr)}`;

    expect(result).toEqual({ id: "coding", outcome: "fail_run" });
    expect(result.files).toBeUndefined();
    expect(result).not.toHaveProperty("code");
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(haystack).not.toContain("::warning::");
    expect(haystack).not.toContain("::error::");
    expect(haystack).not.toContain(TOKEN);
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    stdout.mockRestore();
    stderr.mockRestore();
    fetchSpy.mockRestore();
  });

  it("maps fail_after_backoff WakatimeClientError to no files", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw new WakatimeClientError(
        "fail_after_backoff",
        `rate limited ${TOKEN}`,
        429,
      );
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });

    const result = await render(codingRequest());

    expect(result).toEqual({ id: "coding", outcome: "fail_after_backoff" });
    expect(result.files).toBeUndefined();
    expect(result).not.toHaveProperty("code");
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("maps fail_job WakatimeClientError to no files", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw new WakatimeClientError("fail_job", `job failed ${TOKEN}`);
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });

    const result = await render(codingRequest());

    expect(result).toEqual({ id: "coding", outcome: "fail_job" });
    expect(result.files).toBeUndefined();
    expect(result).not.toHaveProperty("code");
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("rethrows unknown errors via mapRenderError", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const boom = new Error("disk full");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => {
      throw boom;
    });
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });

    await expect(render(codingRequest())).rejects.toBe(boom);
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders editors from the shared wakatime client", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const payload = payloadFromFixture("last_7_days.json");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () => payload);
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });
    const config = parseConfig({
      yaml: `version: 1
format: svg
plugins:
  wakatime:
    widgets:
      editors: {}
`,
    });
    const options = config.plugins.wakatime?.widgets?.editors;
    if (options === undefined) {
      throw new Error("expected editors options");
    }
    const base = codingRequest();

    const result = await render({
      ...base,
      id: "editors",
      options,
      config,
    });

    expect(result).toMatchObject({
      id: "editors",
      outcome: "render",
      files: [{ path: "editors.svg" }],
    });
    expect(fetchStats).toHaveBeenCalledWith({
      range: "last_7_days",
      include: ["editors"],
      limit: 8,
    });
    expect(String(result.files?.[0]?.contents)).toMatch(/width="480"/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("throws UnhandledWakatimeWidgetError for non-coding ids", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fetchStats = vi.fn<WakatimeClient["fetchStats"]>(async () =>
      payloadFromFixture("last_7_days.json"),
    );
    const render = createWakatimeRenderWidget({
      client: fakeClient(fetchStats),
    });
    const request = codingRequest();

    await expect(render({ ...request, id: "stats" })).rejects.toBeInstanceOf(
      UnhandledWakatimeWidgetError,
    );
    expect(fetchStats).not.toHaveBeenCalled();
    expect(vi.mocked(buildCodingCard)).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
