import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runMain } from "../main.ts";

const CASES = [
  {
    pack: "npm",
    downloads: "npm-downloads",
    metadata: "npm-package",
    downloadHostname: "api.npmjs.org",
    downloadBody: {
      package: "fixture",
      downloads: [{ day: "2026-11-01", downloads: 0 }],
    },
    metadataPath: "/fixture/latest",
    metadataBody: {
      name: "fixture",
      version: "1.0.0",
      license: "MIT",
      description: "Fixture package",
    },
  },
  {
    pack: "pypi",
    downloads: "pypi-downloads",
    metadata: "pypi-project",
    downloadHostname: "pypistats.org",
    downloadBody: { package: "fixture", data: { last_day: 0, last_month: 5 } },
    metadataPath: "/pypi/fixture/json",
    metadataBody: {
      info: {
        name: "fixture",
        version: "1.0.0",
        license: "MIT",
        summary: "Fixture package",
      },
    },
  },
] as const;

describe("package demands through the Action entry point", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    await Promise.all(
      tempDirs
        .splice(0)
        .map((dir) => rm(dir, { recursive: true, force: true })),
    );
  });

  async function run(pack: string, widgets: readonly string[]) {
    const cwd = await mkdtemp(join(tmpdir(), "profile-bits-package-demand-"));
    tempDirs.push(cwd);
    const result = await runMain({
      inputs: { github_token: "ghs_test_value", output_action: "none" },
      env: { GITHUB_WORKSPACE: cwd },
      fs: {
        existsSync: () => true,
        readFileSync: () =>
          [
            "version: 1",
            "format: svg",
            "output_pair: true",
            "plugins:",
            `  ${pack}:`,
            "    package: fixture",
            "    widgets:",
            ...widgets.map((widget) => `      ${widget}: {}`),
          ].join("\n"),
      },
    });
    for (const file of result.files) {
      expect(await readFile(join(cwd, file), "utf8")).toMatch(/<svg\b/);
    }
    return result;
  }

  it.each(CASES)(
    "$pack keeps the healthy download pair when metadata fails",
    async (fixture) => {
      const fetchMock = vi.fn(async (input: string | URL) => {
        const url = new URL(input);
        if (url.hostname === fixture.downloadHostname) {
          return Response.json(fixture.downloadBody);
        }
        expect(url.pathname).toBe(fixture.metadataPath);
        return new Response(null, { status: 429 });
      });
      vi.stubGlobal("fetch", fetchMock);
      const result = await run(fixture.pack, [
        fixture.downloads,
        fixture.metadata,
      ]);
      expect(result.files).toEqual([
        `profile-bits/${fixture.downloads}.svg`,
        `profile-bits/${fixture.downloads}-dark.svg`,
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it.each(CASES)(
    "$pack keeps the healthy metadata pair when downloads fail",
    async (fixture) => {
      const fetchMock = vi.fn(async (input: string | URL) => {
        const url = new URL(input);
        if (url.hostname === fixture.downloadHostname) {
          return new Response(null, { status: 429 });
        }
        expect(url.pathname).toBe(fixture.metadataPath);
        return Response.json(fixture.metadataBody);
      });
      vi.stubGlobal("fetch", fetchMock);
      const result = await run(fixture.pack, [
        fixture.downloads,
        fixture.metadata,
      ]);
      expect(result.files).toEqual([
        `profile-bits/${fixture.metadata}.svg`,
        `profile-bits/${fixture.metadata}-dark.svg`,
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it.each(CASES)(
    "$pack only fetches metadata for a metadata-only pair",
    async (fixture) => {
      const fetchMock = vi.fn(async (input: string | URL) => {
        const url = new URL(input);
        expect(url.hostname).not.toBe(fixture.downloadHostname);
        expect(url.pathname).toBe(fixture.metadataPath);
        return Response.json(fixture.metadataBody);
      });
      vi.stubGlobal("fetch", fetchMock);
      const result = await run(fixture.pack, [fixture.metadata]);
      expect(result.files).toEqual([
        `profile-bits/${fixture.metadata}.svg`,
        `profile-bits/${fixture.metadata}-dark.svg`,
      ]);
      expect(result.skipped).toEqual([]);
      expect(fetchMock).toHaveBeenCalledOnce();
    },
  );
});
