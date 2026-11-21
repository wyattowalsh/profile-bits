import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { releasesViewModel } from "./view-model.js";
import { ReleasesWidget } from "./widget.js";

export async function renderMusicbrainzReleasesSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = releasesViewModel(input.payload);
  const node = await fromJsx(
    createElement(ReleasesWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
