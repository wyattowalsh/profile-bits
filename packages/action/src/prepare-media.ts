import {
  type CardMediaProvider,
  createCardMediaLoader,
} from "@profile-bits/integrations/card-media";
import {
  MAX_RENDER_IMAGE_BYTES,
  type Node,
  prepareRenderImages,
} from "@profile-bits/renderer";

export function createActionCardMedia(provider: CardMediaProvider) {
  const load = createCardMediaLoader(provider, {
    maxBytes: MAX_RENDER_IMAGE_BYTES,
  });
  return (node: Node, signal?: AbortSignal) =>
    prepareRenderImages(node, load, signal);
}
