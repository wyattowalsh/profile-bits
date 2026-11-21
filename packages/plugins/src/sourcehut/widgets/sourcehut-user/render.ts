import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { sourcehutUserViewModel } from "./view-model.js";
import { SourcehutUserWidget } from "./widget.js";

export async function renderSourcehutUserSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = sourcehutUserViewModel(input.payload);
  const node = await fromJsx(
    createElement(SourcehutUserWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
