import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { s2AuthorViewModel } from "./view-model.js";
import { S2AuthorWidget } from "./widget.js";

export async function renderS2AuthorSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = s2AuthorViewModel(input.payload);
  const node = await fromJsx(
    createElement(S2AuthorWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
