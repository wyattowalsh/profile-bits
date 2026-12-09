import type { Node } from "@takumi-rs/helpers";
import { render, type StillFormat } from "./render.js";
import {
  type AnimationFormat,
  type AnimationOptions,
  animationContentType,
  animationExtension,
  renderAnimation,
} from "./render-animation.js";
import { renderSvg } from "./render-svg.js";

export type CardFormat = "svg" | StillFormat | AnimationFormat;
export type CardRenderOptions = AnimationOptions & { animated?: boolean };

const STILL_MIME = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
} as const satisfies Record<StillFormat, string>;

/** Encodes a widget card and pairs it with the corresponding file metadata. */
export async function renderCard(
  node: Node,
  format: CardFormat,
  options: CardRenderOptions = {},
) {
  if (format === "svg") {
    return {
      contents: await renderSvg(node, options),
      extension: "svg" as const,
      mime: "image/svg+xml" as const,
    };
  }
  if (
    format === "gif" ||
    format === "apng" ||
    (format === "webp" && options.animated)
  ) {
    return {
      contents: await renderAnimation(node, format, options),
      extension: animationExtension(format),
      mime: animationContentType(format),
    };
  }
  return {
    contents: await render(node, format, options),
    extension: format,
    mime: STILL_MIME[format],
  };
}
