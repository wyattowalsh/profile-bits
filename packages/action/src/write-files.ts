import type { Stats } from "node:fs";
import {
  chmod,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  rename,
  rm,
  rmdir,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { findWidgetOutputPathConflict } from "@profile-bits/core";
import type { WriteWidgetFiles } from "./engine.ts";
import type { WidgetBlob } from "./output.ts";

export class WriteFilesError extends Error {
  override readonly name = "WriteFilesError";
}

export type WriteFilesHost = {
  cwd: string;
  mkdir: (path: string) => Promise<void>;
  writeFile: (path: string, contents: Uint8Array) => Promise<void>;
  replaceFile: (source: string, destination: string) => Promise<void>;
};

type LocatedFile = {
  relative: string;
  absolute: string;
  bytes: Uint8Array;
};

type StagedFile = {
  destination: string;
  directory: string;
  original?: string;
};

/** Serialize delivery in a checkout, including writes from concurrent processes. */
export async function withWidgetDeliveryLock<Value>(
  cwd: string,
  deliver: () => Promise<Value>,
): Promise<Value> {
  const lock = join(cwd, ".profile-bits-write.lock");
  try {
    await mkdir(lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new WriteFilesError(
        "widget delivery lock exists (.profile-bits-write.lock); check for another run or an interrupted delivery",
      );
    }
    throw error;
  }
  try {
    return await deliver();
  } finally {
    await rmdir(lock);
  }
}

/**
 * Disk-only {@link WriteWidgetFiles}. Engine already prefixes `output_dir`
 * onto each blob path. Does not git-commit.
 */
export function createWriteWidgetFiles(
  host: Partial<WriteFilesHost> = {},
): WriteWidgetFiles {
  const resolved = resolveHost(host);
  return async (files) => {
    const located = locateFiles(files, resolved.cwd);
    if (located.length === 0) return [];
    return withWidgetDeliveryLock(resolved.cwd, () =>
      stageAndWrite(located, resolved),
    );
  };
}

/** For publishers that already hold the checkout delivery lock. */
export async function writeStagedWidgetFiles(
  files: readonly WidgetBlob[],
  cwd: string,
): Promise<readonly string[]> {
  return stageAndWrite(locateFiles(files, cwd), resolveHost({ cwd }));
}

function locateFiles(files: readonly WidgetBlob[], cwd: string): LocatedFile[] {
  const located = files.map((file) => locateFile(cwd, file));
  validateWidgetPaths(located.map((file) => file.relative));
  return located;
}

async function stageAndWrite(
  located: readonly LocatedFile[],
  host: WriteFilesHost,
): Promise<readonly string[]> {
  const paths = located.map((file) => file.relative);
  await assertSafeWriteTargets(host.cwd, paths);
  const tempDirectories: string[] = [];
  const staged: StagedFile[] = [];
  const replaced: StagedFile[] = [];
  let preserveBackups = false;
  try {
    for (const { relative, absolute, bytes } of located) {
      const parent = dirname(absolute);
      await host.mkdir(parent);
      const directory = await mkdtemp(join(parent, ".profile-bits-stage-"));
      tempDirectories.push(directory);
      await writeFile(join(directory, "target"), relative);
      const next = join(directory, "next");
      const previous = await existingFile(absolute);
      const original =
        previous === undefined ? undefined : join(directory, "original");
      if (original !== undefined) {
        await copyFile(absolute, original);
      }
      await host.writeFile(next, bytes);
      if (previous !== undefined) {
        await chmod(next, previous.mode & 0o777);
      }
      staged.push({ destination: absolute, directory, original });
    }
    await assertSafeWriteTargets(host.cwd, paths);
    for (const file of staged) {
      await host.replaceFile(join(file.directory, "next"), file.destination);
      replaced.push(file);
    }
  } catch (error) {
    const rollbackErrors: unknown[] = [];
    for (const file of replaced.reverse()) {
      try {
        if (file.original === undefined) {
          await rm(file.destination);
        } else {
          await rename(file.original, file.destination);
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length > 0) {
      preserveBackups = true;
      throw new AggregateError(
        [error, ...rollbackErrors],
        `widget delivery incomplete; recovery data remains in ${tempDirectories.join(", ")}`,
      );
    }
    throw error;
  } finally {
    if (!preserveBackups) {
      await Promise.all(
        tempDirectories.map((directory) =>
          rm(directory, { recursive: true, force: true }),
        ),
      );
    }
  }
  return paths;
}

async function existingFile(path: string): Promise<Stats | undefined> {
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.nlink !== 1) {
      throw new WriteFilesError("widget target changed before staging");
    }
    return info;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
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
    if (protectedName === ".profile-bits-write.lock") {
      throw new WriteFilesError(
        "widget file path conflicts with the delivery lock",
      );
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
  const conflict = findWidgetOutputPathConflict(paths);
  if (conflict === "duplicate") {
    throw new WriteFilesError("multiple widgets produce the same output file");
  }
  if (conflict === "file-directory") {
    throw new WriteFilesError(
      "a widget output file conflicts with a directory",
    );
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
    replaceFile: options.replaceFile ?? rename,
    mkdir:
      options.mkdir ??
      ((path) => mkdir(path, { recursive: true }).then(() => undefined)),
  };
}
