import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { scrobblesViewModel } from "./view-model.js";
import { ScrobblesWidget } from "./widget.js";

export async function renderScrobblesSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = scrobblesViewModel(input.payload);
  const node = await fromJsx(
    createElement(ScrobblesWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
