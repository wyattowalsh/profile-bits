import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { scoresViewModel } from "./view-model.js";
import { ScoresWidget } from "./widget.js";

export async function renderScoresaberScoresSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = scoresViewModel(input.payload);
  const node = await fromJsx(
    createElement(ScoresWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
