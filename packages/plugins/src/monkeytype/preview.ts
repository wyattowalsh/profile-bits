import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { pbsViewModel } from "./widgets/monkeytype-pbs/view-model.js";
import { PbsWidget } from "./widgets/monkeytype-pbs/widget.js";
import { profileViewModel } from "./widgets/monkeytype-profile/view-model.js";
import { ProfileWidget } from "./widgets/monkeytype-profile/widget.js";

export type MonkeytypePreviewTarget = {
  widget?: "monkeytype-profile" | "monkeytype-pbs";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function monkeytypePreviewElement(
  input: MonkeytypePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "monkeytype-pbs") {
    return createElement(PbsWidget, {
      ...pbsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ProfileWidget, {
    ...profileViewModel(input.payload),
    ...theme,
  });
}

export async function monkeytypePreviewNode(
  input: MonkeytypePreviewTarget,
): Promise<Node> {
  return fromJsx(monkeytypePreviewElement(input));
}
