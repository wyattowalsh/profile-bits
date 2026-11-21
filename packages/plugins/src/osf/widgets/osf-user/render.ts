import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { osfUserViewModel } from "./view-model.js";
import { OsfUserWidget } from "./widget.js";

export async function renderOsfUserSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = osfUserViewModel(input.payload);
  const node = await fromJsx(
    createElement(OsfUserWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
