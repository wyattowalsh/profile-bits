import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { artistViewModel } from "./view-model.js";
import { ArtistWidget } from "./widget.js";

export async function renderMusicbrainzArtistSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = artistViewModel(input.payload);
  const node = await fromJsx(
    createElement(ArtistWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
