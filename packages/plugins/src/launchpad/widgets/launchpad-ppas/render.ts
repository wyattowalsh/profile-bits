import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { launchpadPpasViewModel } from "./view-model.js";
import { LaunchpadPpasWidget } from "./widget.js";

export async function renderLaunchpadPpasSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = launchpadPpasViewModel(input.payload);
  const node = await fromJsx(
    createElement(LaunchpadPpasWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
