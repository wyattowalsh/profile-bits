import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { pbsViewModel } from "./view-model.js";
import { PbsWidget } from "./widget.js";

export async function renderMonkeytypePbsSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = pbsViewModel(input.payload);
  const node = await fromJsx(
    createElement(PbsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
