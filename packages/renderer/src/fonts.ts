import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Renderer as NativeRenderer } from "@takumi-rs/core";
import type { Renderer as WasmRenderer } from "@takumi-rs/wasm/node";

export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 160;

const FONTS_DIR = join(dirname(fileURLToPath(import.meta.url)), "../fonts");

const GEIST_FACES = [
  { file: "Geist-Light.woff2", weight: 300 },
  { file: "Geist-Regular.woff2", weight: 400 },
  { file: "Geist-Medium.woff2", weight: 500 },
  { file: "Geist-SemiBold.woff2", weight: 600 },
  { file: "Geist-Bold.woff2", weight: 700 },
  { file: "Geist-ExtraBold.woff2", weight: 800 },
] as const;

type SharedRenderer =
  | { backend: "native"; renderer: NativeRenderer }
  | { backend: "wasm"; renderer: WasmRenderer };

let rendererPromise: Promise<SharedRenderer> | undefined;

async function loadBackend(): Promise<SharedRenderer> {
  try {
    const { Renderer } = await import("@takumi-rs/core");
    return { backend: "native", renderer: new Renderer() };
  } catch (nativeError) {
    try {
      const { Renderer } = await import("@takumi-rs/wasm/node");
      return { backend: "wasm", renderer: new Renderer() };
    } catch (wasmError) {
      throw new AggregateError(
        [nativeError, wasmError],
        "Unable to initialize either Takumi renderer backend",
      );
    }
  }
}

async function createRenderer(): Promise<SharedRenderer> {
  const shared = await loadBackend();

  for (const face of GEIST_FACES) {
    const data = await readFile(join(FONTS_DIR, face.file));
    await shared.renderer.registerFont({
      name: "Geist",
      data,
      weight: face.weight,
      style: "normal",
      generic: "sans-serif",
    });
  }

  return shared;
}

function getSharedRenderer(): Promise<SharedRenderer> {
  rendererPromise ??= createRenderer().catch((error: unknown) => {
    rendererPromise = undefined;
    throw error;
  });
  return rendererPromise;
}

/** Shared renderer with vendored Geist last-resort faces registered once. */
export async function getRenderer(): Promise<SharedRenderer["renderer"]> {
  return (await getSharedRenderer()).renderer;
}

/** Reports the initialized backend used to render cards. */
export async function getRendererBackend(): Promise<SharedRenderer["backend"]> {
  return (await getSharedRenderer()).backend;
}
