import type { Stats } from "node:fs";
import { lstat, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { WriteWidgetFiles } from "./engine.ts";
import type { WidgetBlob } from "./output.ts";

export class WriteFilesError extends Error {
  override readonly name = "WriteFilesError";
}

export type WriteFilesHost = {
  cwd: string;
  mkdir: (path: string) => Promise<void>;
  writeFile: (path: string, contents: Uint8Array) => Promise<void>;
};

type LocatedFile = {
  relative: string;
  absolute: string;
  bytes: Uint8Array;
};

/**
 * Disk-only {@link WriteWidgetFiles}. Engine already prefixes `output_dir`
 * onto each blob path. Does not git-commit.
 */
export function createWriteWidgetFiles(
  host: Partial<WriteFilesHost> = {},
): WriteWidgetFiles {
  const resolved = resolveHost(host);
  return (files) => writeWidgetFiles(files, resolved);
}

async function writeWidgetFiles(
  files: readonly WidgetBlob[],
  host: WriteFilesHost,
): Promise<readonly string[]> {
  if (files.length === 0) {
    return [];
  }

  const located = files.map((file) => locateFile(host.cwd, file));
  const paths = located.map((file) => file.relative);
  validateWidgetPaths(paths);
  await assertSafeWriteTargets(host.cwd, paths);
  for (const file of located) {
    await host.mkdir(dirname(file.absolute));
    await host.writeFile(file.absolute, file.bytes);
  }
  return paths;
}

function locateFile(cwd: string, file: WidgetBlob): LocatedFile {
  const relative = normalizeWidgetPath(file.path);
  return {
    relative,
    absolute: join(cwd, relative),
    bytes: blobBytes(file.contents),
  };
}

function normalizeWidgetPath(relativePath: string, allowRoot = false): string {
  const portable = relativePath.replaceAll("\\", "/");
  if (portable.startsWith("/") || portable.includes(":")) {
    throw new WriteFilesError("widget file path escapes output_dir");
  }
  for (const character of portable) {
    const code = character.charCodeAt(0);
    if (code < 32 || code === 127) {
      throw new WriteFilesError(
        "widget file path contains a control character",
      );
    }
  }
  const segments = portable
    .split("/")
    .filter((part) => part !== "" && part !== ".");
  if (segments.includes("..")) {
    throw new WriteFilesError("widget file path escapes output_dir");
  }
  if (segments.length === 0 && !allowRoot) {
    throw new WriteFilesError("widget file path must name a file");
  }
  for (const segment of segments) {
    if (segment.endsWith(".") || segment.endsWith(" ")) {
      throw new WriteFilesError(
        "widget file path has an unsupported trailing dot or space",
      );
    }
    const protectedName = segment.toLowerCase();
    if (protectedName === "readme.md") {
      throw new WriteFilesError("Action must not patch README.md");
    }
    if (protectedName === ".git" || protectedName === "git~1") {
      throw new WriteFilesError("Action must not write Git metadata");
    }
  }
  return segments.join("/");
}

export function underWidgetOutputDir(outputDir: string, path: string): string {
  const root = normalizeWidgetPath(outputDir, true);
  const relative = normalizeWidgetPath(path);
  if (root === "" || relative.startsWith(`${root}/`)) {
    return relative;
  }
  if (relative === root) {
    throw new WriteFilesError(
      "widget file path must name a file under output_dir",
    );
  }
  return `${root}/${relative}`;
}

export function validateWidgetPaths(paths: readonly string[]): void {
  const files = new Set(paths.map((path) => path.toLowerCase()));
  if (files.size !== paths.length) {
    throw new WriteFilesError("multiple widgets produce the same output file");
  }
  for (const path of files) {
    for (
      let slash = path.indexOf("/");
      slash !== -1;
      slash = path.indexOf("/", slash + 1)
    ) {
      if (files.has(path.slice(0, slash))) {
        throw new WriteFilesError(
          "a widget output file conflicts with a directory",
        );
      }
    }
  }
}

export async function assertSafeWriteTargets(
  cwd: string,
  paths: readonly string[],
): Promise<void> {
  const inspectedParents = new Set<string>();
  for (const path of paths) {
    const segments = path.split("/");
    let absolute = cwd;
    for (const [index, segment] of segments.entries()) {
      absolute = join(absolute, segment);
      const isFile = index === segments.length - 1;
      if (inspectedParents.has(absolute)) {
        continue;
      }
      let info: Stats;
      try {
        info = await lstat(absolute);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          break;
        }
        throw error;
      }
      if (
        info.isSymbolicLink() ||
        (isFile ? !info.isFile() || info.nlink !== 1 : !info.isDirectory())
      ) {
        throw new WriteFilesError(
          "widget file path conflicts with an unsafe file or directory",
        );
      }
      if (!isFile) {
        inspectedParents.add(absolute);
      }
    }
  }
}

function blobBytes(contents: string | Uint8Array): Uint8Array {
  return typeof contents === "string"
    ? new TextEncoder().encode(contents)
    : contents;
}

function resolveHost(options: Partial<WriteFilesHost>): WriteFilesHost {
  const cwd = options.cwd ?? process.env.GITHUB_WORKSPACE ?? process.cwd();
  return {
    cwd,
    writeFile:
      options.writeFile ?? ((path, contents) => writeFile(path, contents)),
    mkdir:
      options.mkdir ??
      ((path) => mkdir(path, { recursive: true }).then(() => undefined)),
  };
}
