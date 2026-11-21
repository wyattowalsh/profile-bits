import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { Renderer as NativeRenderer } from "@takumi-rs/core";
import type { Renderer as WasmRenderer } from "@takumi-rs/wasm/node";

export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 160;

const GEIST_FACES = [
  { file: new URL("../fonts/Geist-Light.woff2", import.meta.url), weight: 300 },
  {
    file: new URL("../fonts/Geist-Regular.woff2", import.meta.url),
    weight: 400,
  },
  {
    file: new URL("../fonts/Geist-Medium.woff2", import.meta.url),
    weight: 500,
  },
  {
    file: new URL("../fonts/Geist-SemiBold.woff2", import.meta.url),
    weight: 600,
  },
  { file: new URL("../fonts/Geist-Bold.woff2", import.meta.url), weight: 700 },
  {
    file: new URL("../fonts/Geist-ExtraBold.woff2", import.meta.url),
    weight: 800,
  },
] as const;

type SharedRenderer =
  | { backend: "native"; renderer: NativeRenderer }
  | { backend: "wasm"; renderer: WasmRenderer };

let rendererPromise: Promise<SharedRenderer> | undefined;
let wasmRendererPromise: Promise<WasmRenderer> | undefined;
const requireBackend = createRequire(import.meta.url);

async function createRenderer(): Promise<SharedRenderer> {
  let renderer: NativeRenderer;
  try {
    const { Renderer } = requireBackend(
      "@takumi-rs/core",
    ) as typeof import("@takumi-rs/core");
    renderer = new Renderer();
  } catch (nativeError) {
    try {
      return { backend: "wasm", renderer: await getWasmRenderer() };
    } catch (wasmError) {
      throw new AggregateError(
        [nativeError, wasmError],
        "Unable to initialize either Takumi renderer backend",
      );
    }
  }
  return { backend: "native", renderer: await registerFonts(renderer) };
}

async function createWasmRenderer(): Promise<WasmRenderer> {
  const { Renderer } = requireBackend(
    "@takumi-rs/wasm/node",
  ) as typeof import("@takumi-rs/wasm/node");
  return registerFonts(new Renderer());
}

async function registerFonts<Renderer extends SharedRenderer["renderer"]>(
  renderer: Renderer,
): Promise<Renderer> {
  for (const face of GEIST_FACES) {
    const data = await readFile(/* turbopackIgnore: true */ face.file);
    await renderer.registerFont({
      name: "Geist",
      data,
      weight: face.weight,
      style: "normal",
      generic: "sans-serif",
    });
  }

  return renderer;
}

function getSharedRenderer(): Promise<SharedRenderer> {
  rendererPromise ??= createRenderer().catch((error: unknown) => {
    rendererPromise = undefined;
    throw error;
  });
  return rendererPromise;
}

export function getWasmRenderer(): Promise<WasmRenderer> {
  wasmRendererPromise ??= createWasmRenderer().catch((error: unknown) => {
    wasmRendererPromise = undefined;
    throw error;
  });
  return wasmRendererPromise;
}

/** Shared renderer with vendored Geist last-resort faces registered once. */
export async function getRenderer(): Promise<SharedRenderer["renderer"]> {
  return (await getSharedRenderer()).renderer;
}

/** Reports the initialized backend used to render cards. */
export async function getRendererBackend(): Promise<SharedRenderer["backend"]> {
  return (await getSharedRenderer()).backend;
}
