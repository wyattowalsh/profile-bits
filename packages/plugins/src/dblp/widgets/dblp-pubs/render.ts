import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { dblpPubsViewModel } from "./view-model.js";
import { DblpPubsWidget } from "./widget.js";

export async function renderDblpPubsSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = dblpPubsViewModel(input.payload);
  const node = await fromJsx(
    createElement(DblpPubsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
