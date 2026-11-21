import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { tracksViewModel } from "./view-model.js";
import { TracksWidget } from "./widget.js";

export async function renderExercismTracksSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = tracksViewModel(input.payload);
  const node = await fromJsx(
    createElement(TracksWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
