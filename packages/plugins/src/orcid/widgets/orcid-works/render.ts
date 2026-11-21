import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { orcidWorksViewModel } from "./view-model.js";
import { OrcidWorksWidget } from "./widget.js";

export async function renderOrcidWorksSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = orcidWorksViewModel(input.payload);
  const node = await fromJsx(
    createElement(OrcidWorksWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
