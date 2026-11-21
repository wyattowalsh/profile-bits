import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { orcidPersonViewModel } from "./view-model.js";
import { OrcidPersonWidget } from "./widget.js";

export async function renderOrcidPersonSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = orcidPersonViewModel(input.payload);
  const node = await fromJsx(
    createElement(OrcidPersonWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
