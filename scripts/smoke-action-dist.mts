/** Exercise the packed Action from scratch, once per renderer backend. */
import { execFile } from "node:child_process";
import {
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import {
  DIST_DIRNAME,
  GNU_NODE_FILENAME,
  GNU_PACKAGE,
  WASM_FILENAME,
  WASM_PACKAGE,
} from "./package-action.mts";

const runNode = promisify(execFile);
const config = `version: 1
format: png
output_dir: smoke-output
output_pair: false
plugins:
  github:
    widgets:
      demo: {}
`;
const pngHeader = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const wasmHeader = Buffer.from("0061736d01000000", "hex");

// Loaded only by the smoke subprocesses. The child records the actual native
// load and the WASM byte read using APIs already available in Action's Node 24.
const probeSource = `
const fs = require("node:fs");
const { Socket } = require("node:net");
const { syncBuiltinESMExports } = require("node:module");
const { fileURLToPath } = require("node:url");

const attempts = [];
function denyNetwork(api) {
  return () => {
    attempts.push(api);
    throw new Error("Offline Action attempted network access via " + api);
  };
}

globalThis.fetch = denyNetwork("fetch");
Socket.prototype.connect = denyNetwork("socket.connect");

const readFileSync = fs.readFileSync;
let wasmReads = 0;
fs.readFileSync = function (file, ...args) {
  const result = readFileSync(file, ...args);
  const path = file instanceof URL ? fileURLToPath(file) : file;
  if (path === process.env.PROFILE_BITS_SMOKE_WASM) wasmReads++;
  return result;
};
syncBuiltinESMExports();

process.on("exit", () => {
  const addons = process.report.getReport().sharedObjects.filter((path) => path.endsWith(".node"));
  fs.writeFileSync(process.env.PROFILE_BITS_SMOKE_REPORT, JSON.stringify({ addons, wasmReads, attempts }));
});
`;

type Mode = "native" | "wasm";
type Probe = { addons: string[]; wasmReads: number; attempts: string[] };

export async function smokeActionDist(source: string): Promise<string[]> {
  const extraction = await mkdtemp(
    join(await realpath(tmpdir()), "profile-bits-action-smoke-"),
  );
  try {
    const dist = join(extraction, DIST_DIRNAME);
    await cp(source, dist, {
      recursive: true,
      async filter(path) {
        const entry = await lstat(path);
        if (!entry.isDirectory() && !entry.isFile()) {
          throw new Error(
            `packed Action contains a non-regular entry: ${path}`,
          );
        }
        return true;
      },
    });
    const entry = join(dist, "index.js");
    const addon = join(dist, "node_modules", GNU_PACKAGE, GNU_NODE_FILENAME);
    const wasm = join(dist, "node_modules", WASM_PACKAGE, "pkg", WASM_FILENAME);
    for (const file of [entry, addon, wasm]) {
      if (!(await lstat(file)).isFile())
        throw new Error(`expected a packed file: ${file}`);
    }
    if (
      !(await readFile(wasm)).subarray(0, wasmHeader.length).equals(wasmHeader)
    ) {
      throw new Error(`invalid WASM header: ${wasm}`);
    }
    const preload = join(extraction, "probe.cjs");
    await writeFile(preload, probeSource);

    const modes: Mode[] = ["native", "wasm"];
    const results = await Promise.allSettled(
      modes.map(async (mode) => {
        try {
          await runSmoke(mode, { extraction, entry, preload, addon, wasm });
          return `ok: ${mode} rendered 480x160 demo.png with output_action=none`;
        } catch (error) {
          throw new Error(
            `${mode}: ${error instanceof Error ? error.message : String(error)}`,
            { cause: error },
          );
        }
      }),
    );
    const diagnostics = results.map((result) =>
      result.status === "fulfilled" ? result.value : result.reason.message,
    );
    if (results.some((result) => result.status === "rejected")) {
      throw new Error(diagnostics.join("\n"));
    }
    return diagnostics;
  } finally {
    await rm(extraction, { recursive: true, force: true });
  }
}

async function runSmoke(
  mode: Mode,
  paths: {
    extraction: string;
    entry: string;
    preload: string;
    addon: string;
    wasm: string;
  },
): Promise<void> {
  const workspace = join(paths.extraction, mode);
  const githubOutput = join(workspace, "github-output");
  const probePath = join(workspace, "probe.json");
  await mkdir(workspace);
  await writeFile(join(workspace, "demo.yml"), config);
  await writeFile(githubOutput, "");
  const { stdout, stderr } = await runNode(
    process.execPath,
    [
      "--permission",
      `--allow-fs-read=${paths.extraction}`,
      `--allow-fs-write=${workspace}`,
      mode === "native" ? "--allow-addons" : "--no-addons",
      "--require",
      paths.preload,
      paths.entry,
    ],
    {
      cwd: workspace,
      env: {
        GITHUB_ACTIONS: "true",
        GITHUB_OUTPUT: githubOutput,
        GITHUB_WORKSPACE: workspace,
        HOME: workspace,
        INPUT_CONFIG: "demo.yml",
        INPUT_GITHUB_TOKEN: "profile-bits-static-demo-fixture",
        INPUT_OUTPUT_ACTION: "none",
        INPUT_USER: "demo-user",
        PROFILE_BITS_SMOKE_REPORT: probePath,
        PROFILE_BITS_SMOKE_WASM: paths.wasm,
        TMPDIR: workspace,
      },
      timeout: 60_000,
      maxBuffer: 256_000,
    },
  );
  try {
    const probe = JSON.parse(await readFile(probePath, "utf8")) as Probe;
    if (probe.attempts.length > 0)
      throw new Error(
        `unexpected network access: ${probe.attempts.join(", ")}`,
      );
    if (
      mode === "native" &&
      (probe.addons.length !== 1 ||
        probe.addons[0] !== paths.addon ||
        probe.wasmReads !== 0)
    ) {
      throw new Error(
        `expected the shipped native addon and zero WASM reads, got addons ${JSON.stringify(probe.addons)} and ${probe.wasmReads} WASM reads`,
      );
    }
    if (
      mode === "wasm" &&
      (probe.addons.length !== 0 || probe.wasmReads === 0)
    ) {
      throw new Error(
        `expected the shipped WASM bytes and zero native addons, got addons ${JSON.stringify(probe.addons)} and ${probe.wasmReads} WASM reads`,
      );
    }

    const reported = (await readFile(githubOutput, "utf8"))
      .trimEnd()
      .split(/\r?\n/)
      .sort();
    if (
      reported.join("\n") !==
      "did_commit=false\nfiles=smoke-output/demo.png\nskipped="
    ) {
      throw new Error(`unexpected GITHUB_OUTPUT: ${JSON.stringify(reported)}`);
    }
    const files = await readdir(join(workspace, "smoke-output"), {
      withFileTypes: true,
    });
    if (
      files.length !== 1 ||
      files[0].name !== "demo.png" ||
      !files[0].isFile()
    ) {
      throw new Error(
        `expected only demo.png, got ${JSON.stringify(files.map((file) => file.name))}`,
      );
    }
    const bytes = await readFile(join(workspace, "smoke-output", "demo.png"));
    if (
      bytes.length < 33 ||
      !bytes.subarray(0, pngHeader.length).equals(pngHeader)
    ) {
      throw new Error("demo.png does not have a PNG signature and IHDR");
    }
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width !== 480 || height !== 160) {
      throw new Error(`expected demo.png at 480x160, got ${width}x${height}`);
    }
  } catch (error) {
    const logs = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}${logs ? `\n${logs}` : ""}`,
      { cause: error },
    );
  }
}

const usage = "Usage: node scripts/smoke-action-dist.mts [--dir <path>]";

async function main(argv: readonly string[]): Promise<void> {
  const [option, path, ...rest] = argv;
  if (argv.length === 1 && (option === "--help" || option === "-h")) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  if (
    argv.length > 0 &&
    (option !== "--dir" || !path || path.startsWith("-") || rest.length > 0)
  ) {
    throw new Error(usage);
  }
  process.stdout.write(
    `${(await smokeActionDist(resolve(path ?? DIST_DIRNAME))).join("\n")}\n`,
  );
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  }
}
