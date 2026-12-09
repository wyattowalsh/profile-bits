import type { Node } from "@takumi-rs/helpers";
import { assertTakumiTree } from "./assert-tree.js";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  getRenderer,
  getWasmRenderer,
} from "./fonts.js";
import {
  type RenderAssetOptions,
  takumiRenderAssets,
} from "./render-images.js";
import { withTakumi } from "./takumi-wrap.js";

export { CARD_HEIGHT, CARD_WIDTH };

export const STILL_FORMATS = ["png", "jpeg", "webp", "ico"] as const;
export type StillFormat = (typeof STILL_FORMATS)[number];

const STILL_FORMAT_SET = new Set<string>(STILL_FORMATS);

export function isStillFormat(format: string): format is StillFormat {
  return STILL_FORMAT_SET.has(format);
}

/** Raster still: png | jpeg | webp | ico at 480×160. */
export async function render(
  node: Node,
  format: StillFormat,
  options: RenderAssetOptions = {},
): Promise<Uint8Array> {
  if (!isStillFormat(format)) {
    throw new TypeError(
      `unsupported still format: ${format} (expected ${STILL_FORMATS.join(" | ")})`,
    );
  }
  return renderStill(node, format, getRenderer, options);
}

/** Render a 480×160 layout preview using the shipped WASM renderer. */
export function renderWasmLayout(
  node: Node,
  options: RenderAssetOptions = {},
): Promise<Uint8Array> {
  return renderStill(node, "png", getWasmRenderer, options);
}

function renderStill(
  node: Node,
  format: StillFormat,
  loadRenderer: typeof getRenderer,
  options: RenderAssetOptions,
): Promise<Uint8Array> {
  return withTakumi(async () => {
    assertTakumiTree(node);
    const renderer = await loadRenderer();
    const bytes = await renderer.render(node, {
      // ICO directory entries are u8; Takumi rejects width/height outside 1..=256.
      // 240×80 is half of 480×160 and keeps the card's 3:1 aspect.
      width: format === "ico" ? 240 : CARD_WIDTH,
      height: format === "ico" ? 80 : CARD_HEIGHT,
      format,
      ...takumiRenderAssets(options),
    });

    return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  });
}
