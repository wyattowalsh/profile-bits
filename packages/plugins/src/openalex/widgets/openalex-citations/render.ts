import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { citationsViewModel } from "./view-model.js";
import { CitationsWidget } from "./widget.js";

export async function renderCitationsSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = citationsViewModel(input.payload);
  const node = await fromJsx(
    createElement(CitationsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
