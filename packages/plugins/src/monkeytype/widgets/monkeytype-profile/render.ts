import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { profileViewModel } from "./view-model.js";
import { ProfileWidget } from "./widget.js";

export async function renderMonkeytypeProfileSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = profileViewModel(input.payload);
  const node = await fromJsx(
    createElement(ProfileWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
