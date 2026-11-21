import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { s2PapersViewModel } from "./view-model.js";
import { S2PapersWidget } from "./widget.js";

export async function renderS2PapersSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = s2PapersViewModel(input.payload);
  const node = await fromJsx(
    createElement(S2PapersWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
