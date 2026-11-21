import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { osfNodesViewModel } from "./view-model.js";
import { OsfNodesWidget } from "./widget.js";

export async function renderOsfNodesSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = osfNodesViewModel(input.payload);
  const node = await fromJsx(
    createElement(OsfNodesWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
