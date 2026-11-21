import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { launchpadPpasViewModel } from "./widgets/launchpad-ppas/view-model.js";
import { LaunchpadPpasWidget } from "./widgets/launchpad-ppas/widget.js";
import { launchpadUserViewModel } from "./widgets/launchpad-user/view-model.js";
import { LaunchpadUserWidget } from "./widgets/launchpad-user/widget.js";

export type LaunchpadPreviewTarget = {
  widget?: "launchpad-user" | "launchpad-ppas";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function launchpadPreviewElement(
  input: LaunchpadPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "launchpad-ppas") {
    return createElement(LaunchpadPpasWidget, {
      ...launchpadPpasViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(LaunchpadUserWidget, {
    ...launchpadUserViewModel(input.payload),
    ...theme,
  });
}

export async function launchpadPreviewNode(
  input: LaunchpadPreviewTarget,
): Promise<Node> {
  return fromJsx(launchpadPreviewElement(input));
}
