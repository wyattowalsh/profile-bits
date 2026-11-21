import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { activityViewModel } from "./view-model.js";
import { ActivityWidget } from "./widget.js";

export async function renderActivitySvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = activityViewModel(input.payload);
  const node = await fromJsx(
    createElement(ActivityWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
