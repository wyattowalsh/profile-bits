import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { osfNodesViewModel } from "./widgets/osf-nodes/view-model.js";
import { OsfNodesWidget } from "./widgets/osf-nodes/widget.js";
import { osfUserViewModel } from "./widgets/osf-user/view-model.js";
import { OsfUserWidget } from "./widgets/osf-user/widget.js";

export type OsfPreviewTarget = {
  widget?: "osf-user" | "osf-nodes";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function osfPreviewElement(input: OsfPreviewTarget): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "osf-nodes") {
    return createElement(OsfNodesWidget, {
      ...osfNodesViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(OsfUserWidget, {
    ...osfUserViewModel(input.payload),
    ...theme,
  });
}

export async function osfPreviewNode(input: OsfPreviewTarget): Promise<Node> {
  return fromJsx(osfPreviewElement(input));
}
