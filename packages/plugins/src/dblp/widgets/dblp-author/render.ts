import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { dblpAuthorViewModel } from "./view-model.js";
import { DblpAuthorWidget } from "./widget.js";

export async function renderDblpAuthorSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = dblpAuthorViewModel(input.payload);
  const node = await fromJsx(
    createElement(DblpAuthorWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
