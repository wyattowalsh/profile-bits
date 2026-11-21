import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createWriteWidgetFiles } from "./write-files.ts";

const CWD = "/repo";
const RELATIVE = "profile-bits/wakatime.svg";
const ABSOLUTE = `${CWD}/${RELATIVE}`;
const PARENT = `${CWD}/profile-bits`;
const SVG = "<svg />";

function bytes(contents: string): Uint8Array {
  return new TextEncoder().encode(contents);
}

function createHarness() {
  const written = new Map<string, Uint8Array>();
  const directories = new Map<string, true>();
  const writeFile = vi.fn(async (path: string, contents: Uint8Array) => {
    written.set(path, contents);
  });
  const mkdir = vi.fn(async (path: string) => {
    directories.set(path, true);
  });
  const writeFiles = createWriteWidgetFiles({
    cwd: CWD,
    writeFile,
    mkdir,
  });
  return { writeFiles, writeFile, mkdir, written, directories };
}

describe("createWriteWidgetFiles", () => {
  it("writes svg bytes under a cwd-relative path and returns paths", async () => {
    const { writeFiles, writeFile, mkdir, written, directories } =
      createHarness();
    const svg = bytes(SVG);

    const paths = await writeFiles([{ path: RELATIVE, contents: svg }]);

    expect(paths).toEqual([RELATIVE]);
    expect(mkdir).toHaveBeenCalledWith(PARENT);
    expect(writeFile).toHaveBeenCalledWith(ABSOLUTE, svg);
    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(written.get(ABSOLUTE)).toEqual(svg);
    expect(directories.has(PARENT)).toBe(true);
  });

  it("encodes string contents as utf8", async () => {
    const { writeFiles, writeFile } = createHarness();

    const paths = await writeFiles([{ path: RELATIVE, contents: SVG }]);

    expect(paths).toEqual([RELATIVE]);
    expect(writeFile).toHaveBeenCalledWith(ABSOLUTE, bytes(SVG));
  });

  it("rejects README.md without writing", async () => {
    const { writeFiles, writeFile, mkdir } = createHarness();

    await expect(
      writeFiles([{ path: "README.md", contents: "# patched" }]),
    ).rejects.toThrow(/README\.md/);

    expect(writeFile).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
  });

  it("rejects .. path segments without writing", async () => {
    const { writeFiles, writeFile, mkdir } = createHarness();

    await expect(
      writeFiles([{ path: "../secrets.svg", contents: SVG }]),
    ).rejects.toThrow(/escapes/);

    expect(writeFile).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
  });

  it("returns [] for an empty list without writing", async () => {
    const { writeFiles, writeFile, mkdir } = createHarness();

    const paths = await writeFiles([]);

    expect(paths).toEqual([]);
    expect(writeFile).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
  });

  it.each([
    "/absolute.svg",
    "C:/absolute.svg",
    "nested/.git/config",
    "nested/readme.md",
    "card\noutput.svg",
  ])("rejects unsafe output path before writing any files", async (unsafe) => {
    const { writeFiles, writeFile, mkdir } = createHarness();
    await expect(
      writeFiles([
        { path: RELATIVE, contents: SVG },
        { path: unsafe, contents: SVG },
      ]),
    ).rejects.toThrow();
    expect(writeFile).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
  });

  it("rejects equivalent output paths before any disk writes", async () => {
    const { writeFiles, writeFile, mkdir } = createHarness();
    await expect(
      writeFiles([
        { path: RELATIVE, contents: SVG },
        { path: "profile-bits/./wakatime.svg", contents: SVG },
      ]),
    ).rejects.toThrow(/same output file/);
    expect(writeFile).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
  });

  it("rejects a linked target without materializing the earlier valid file", async () => {
    const root = await mkdtemp(join(tmpdir(), "profile-bits-files-fixture-"));
    try {
      const cwd = join(root, "checkout");
      const outside = join(root, "outside");
      await mkdir(cwd);
      await mkdir(outside);
      await writeFile(join(outside, "card.svg"), "outside original");
      await symlink(outside, join(cwd, "link"), "dir");

      await expect(
        createWriteWidgetFiles({ cwd })([
          { path: RELATIVE, contents: SVG },
          { path: "link/card.svg", contents: SVG },
        ]),
      ).rejects.toThrow(/unsafe file or directory/);
      await expect(readFile(join(outside, "card.svg"), "utf8")).resolves.toBe(
        "outside original",
      );
      await expect(stat(join(cwd, RELATIVE))).rejects.toMatchObject({
        code: "ENOENT",
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
