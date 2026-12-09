import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GNU_NODE_FILENAME,
  GNU_PACKAGE,
  WASM_FILENAME,
  WASM_PACKAGE,
} from "./package-action.mts";
import { smokeActionDist } from "./smoke-action-dist.mts";

const fixtureSource = String.raw`
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

assert.equal(process.env.GITHUB_TOKEN, undefined);
assert.equal(process.env.NODE_OPTIONS, undefined);
assert.equal(process.env.NODE_PATH, undefined);
assert.equal(process.env.HOME, process.cwd());
assert.equal(process.env.GITHUB_WORKSPACE, process.cwd());
assert.equal(process.env.INPUT_OUTPUT_ACTION, "none");
const config = fs.readFileSync(process.env.INPUT_CONFIG, "utf8");
assert.match(config, /demo:/);
assert.throws(() => fs.readFileSync(path.join(__dirname, "..", "..", "../etc/passwd")), { code: "ERR_ACCESS_DENIED" });
assert.throws(() => require("node:child_process").execFileSync(process.execPath, ["--version"]), { code: "ERR_ACCESS_DENIED" });

if (process.execArgv.includes("--no-addons")) {
  new WebAssembly.Module(fs.readFileSync(new URL("file://" + process.env.PROFILE_BITS_SMOKE_WASM)));
}

fs.mkdirSync("smoke-output");
if (config.includes("format: gif")) {
  const gif = Buffer.from("474946383961e001a000800000000000ffffff2c00000000010001000002024401002c00000000010001000002024401003b", "hex");
  fs.writeFileSync("smoke-output/demo.gif", gif);
  fs.writeFileSync(process.env.GITHUB_OUTPUT, "files=smoke-output/demo.gif\ndid_commit=false\nskipped=\n");
} else {
  const png = Buffer.alloc(33);
  Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(png);
  png.writeUInt32BE(WIDTH, 16);
  png.writeUInt32BE(160, 20);
  fs.writeFileSync("smoke-output/demo.png", png);
  png[32] = 1;
  fs.writeFileSync("smoke-output/demo-dark.png", png);
  fs.writeFileSync(process.env.GITHUB_OUTPUT, "files=smoke-output/demo.png,smoke-output/demo-dark.png\ndid_commit=false\nskipped=\n");
}
`;

describe("packed Action runtime smoke", () => {
  let directory: string;
  let dist: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "profile-bits-smoke-test-"));
    dist = join(directory, "dist");
    const wasm = join(dist, "node_modules", WASM_PACKAGE, "pkg", WASM_FILENAME);
    const addon = join(dist, "node_modules", GNU_PACKAGE, GNU_NODE_FILENAME);
    await mkdir(dirname(wasm), { recursive: true });
    await mkdir(dirname(addon), { recursive: true });
    await writeFile(wasm, Buffer.from("0061736d01000000", "hex"));
    await writeFile(addon, "native placeholder");
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("runs the isolated child twice and requires evidence of the native load", async () => {
    await writeFile(
      join(dist, "index.js"),
      fixtureSource.replace("WIDTH", "480"),
    );
    await expect(smokeActionDist(dist)).rejects.toThrow(
      /native: expected the shipped native addon[\s\S]*ok: wasm rendered 480x160 paired PNGs and a multi-frame GIF/,
    );
  });

  it("rejects the wrong dimensions even when WASM is used", async () => {
    await writeFile(
      join(dist, "index.js"),
      fixtureSource.replace("WIDTH", "481"),
    );
    await expect(smokeActionDist(dist)).rejects.toThrow(
      /wasm: expected demo\.png at 480x160, got 481x160/,
    );
  });

  it("rejects truncated animation bytes in the WASM-only diagnostic", async () => {
    await writeFile(
      join(dist, "index.js"),
      fixtureSource
        .replace("WIDTH", "480")
        .replace("02024401003b", "0202440100"),
    );
    await expect(smokeActionDist(dist, true)).rejects.toThrow(
      /wasm: demo\.gif does not have a complete multi-frame GIF/,
    );
  });

  it("rejects a network attempt even if the Action catches it", async () => {
    const fixture = `${fixtureSource.replace("WIDTH", "480")}\ntry { fetch("https://fixture.invalid"); } catch {}`;
    await writeFile(join(dist, "index.js"), fixture);
    await expect(smokeActionDist(dist)).rejects.toThrow(
      /wasm: unexpected network access: fetch/,
    );
  });

  it("rejects an artifact that links to a file outside its tree", async () => {
    const external = join(directory, "external.js");
    await writeFile(external, "");
    await symlink(external, join(dist, "index.js"));
    await expect(smokeActionDist(dist)).rejects.toThrow(
      /non-regular entry.*index\.js/,
    );
  });
});
