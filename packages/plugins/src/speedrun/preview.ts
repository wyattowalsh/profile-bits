import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { pbsViewModel } from "./widgets/speedrun-pbs/view-model.js";
import { PbsWidget } from "./widgets/speedrun-pbs/widget.js";
import { userViewModel } from "./widgets/speedrun-user/view-model.js";
import { UserWidget } from "./widgets/speedrun-user/widget.js";

export type SpeedrunPreviewTarget = {
  widget?: "speedrun-user" | "speedrun-pbs";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function speedrunPreviewElement(
  input: SpeedrunPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "speedrun-pbs") {
    return createElement(PbsWidget, {
      ...pbsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(UserWidget, {
    ...userViewModel(input.payload),
    ...theme,
  });
}

export async function speedrunPreviewNode(
  input: SpeedrunPreviewTarget,
): Promise<Node> {
  return fromJsx(speedrunPreviewElement(input));
}
