import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const pngHeader = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
export const SMOKE_CONFIG_PATH = "profile-bits.yml";
export const SMOKE_OUTPUT_DIR = "smoke-output";
export const SMOKE_TOKEN = "profile-bits-static-demo-fixture";

export type SmokeFixture = {
  config: string;
  files: readonly string[];
  skipped: string;
};

const demo = `plugins:
  github:
    widgets:
      demo:`;

export const PAIRED_STILL: SmokeFixture = {
  files: ["demo.png", "demo-dark.png"],
  skipped: "",
  config: `version: 1
format: png
output_dir: ${SMOKE_OUTPUT_DIR}
output_pair: true
${demo} {}
`,
};

export const ANIMATED: SmokeFixture = {
  files: ["demo.gif"],
  skipped: "",
  config: `version: 1
format: gif
output_dir: ${SMOKE_OUTPUT_DIR}
output_pair: false
animated: true
${demo}
        animate: true
`,
};

export const WITH_SKIP: SmokeFixture = {
  ...PAIRED_STILL,
  skipped: "github/stats:contributions",
  config: `${PAIRED_STILL.config}      stats:
        include_private: true
        include: [contributions]
`,
};

export function expectedOutputPaths(fixture: SmokeFixture): string[] {
  return fixture.files.map((file) => `${SMOKE_OUTPUT_DIR}/${file}`);
}

export async function verifyActionOutputs(
  githubOutput: string,
  fixture: SmokeFixture,
): Promise<void> {
  const actual = (await readFile(githubOutput, "utf8"))
    .trimEnd()
    .split(/\r?\n/)
    .sort();
  const expected = [
    "did_commit=false",
    `files=${expectedOutputPaths(fixture).join(",")}`,
    `skipped=${fixture.skipped}`,
  ];
  if (actual.join("\n") !== expected.join("\n")) {
    throw new Error(`unexpected GITHUB_OUTPUT: ${JSON.stringify(actual)}`);
  }
}

export async function verifySmokeFiles(
  workspace: string,
  fixture: SmokeFixture,
): Promise<void> {
  const directory = join(workspace, SMOKE_OUTPUT_DIR);
  const actual = await readdir(directory, { withFileTypes: true });
  if (
    actual.length !== fixture.files.length ||
    actual.some(
      (entry) => !entry.isFile() || !fixture.files.includes(entry.name),
    )
  ) {
    throw new Error(
      `expected ${fixture.files.join(", ")}, got ${actual.map(({ name }) => name).join(", ")}`,
    );
  }
  const encoded = await Promise.all(
    fixture.files.map((file) => readFile(join(directory, file))),
  );
  for (const [index, file] of fixture.files.entries()) {
    const bytes = encoded[index];
    if (file.endsWith(".png")) {
      if (
        bytes.length < 33 ||
        !bytes.subarray(0, pngHeader.length).equals(pngHeader)
      ) {
        throw new Error(`${file} does not have a PNG signature and IHDR`);
      }
      assertSize(file, bytes.readUInt32BE(16), bytes.readUInt32BE(20));
    } else {
      assertAnimatedGif(file, bytes);
    }
  }
  if (encoded.length === 2 && encoded[0].equals(encoded[1])) {
    throw new Error("light and dark fixture PNGs are byte-identical");
  }
}

function assertSize(file: string, width: number, height: number): void {
  if (width !== 480 || height !== 160) {
    throw new Error(`expected ${file} at 480x160, got ${width}x${height}`);
  }
}

function skipBlocks(bytes: Buffer, offset: number): number {
  while (offset < bytes.length) {
    const blockSize = bytes.readUInt8(offset++);
    if (blockSize === 0) return offset;
    offset += blockSize;
  }
  throw new Error("truncated GIF data blocks");
}

function colorTableSize(packed: number): number {
  return packed & 0x80 ? 3 * (2 << (packed & 7)) : 0;
}

function assertAnimatedGif(file: string, bytes: Buffer): void {
  if (bytes.length < 14 || !/^GIF8[79]a$/.test(bytes.toString("ascii", 0, 6))) {
    throw new Error(`${file} does not have a GIF header`);
  }
  assertSize(file, bytes.readUInt16LE(6), bytes.readUInt16LE(8));
  let offset = 13 + colorTableSize(bytes.readUInt8(10));
  let frames = 0;
  while (offset < bytes.length) {
    const block = bytes.readUInt8(offset++);
    if (block === 0x3b && frames > 1) return;
    if (block === 0x21) {
      offset = skipBlocks(bytes, offset + 1);
    } else if (block === 0x2c && offset + 9 < bytes.length) {
      const packed = bytes.readUInt8(offset + 8);
      offset = skipBlocks(bytes, offset + 10 + colorTableSize(packed));
      frames++;
    } else {
      break;
    }
  }
  throw new Error(`${file} does not have a complete multi-frame GIF`);
}
