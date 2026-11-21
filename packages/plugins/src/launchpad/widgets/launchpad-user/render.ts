import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { launchpadUserViewModel } from "./view-model.js";
import { LaunchpadUserWidget } from "./widget.js";

export async function renderLaunchpadUserSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = launchpadUserViewModel(input.payload);
  const node = await fromJsx(
    createElement(LaunchpadUserWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
