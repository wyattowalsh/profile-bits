import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { activitiesViewModel } from "./view-model.js";
import { ActivitiesWidget } from "./widget.js";

export async function renderActivitiesSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = activitiesViewModel(input.payload);
  const node = await fromJsx(
    createElement(ActivitiesWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
