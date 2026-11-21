import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { listViewModel } from "./widgets/codeberg-repos/view-model.js";
import { ListWidget } from "./widgets/codeberg-repos/widget.js";
import { statViewModel } from "./widgets/codeberg-stars/view-model.js";
import { StatWidget } from "./widgets/codeberg-stars/widget.js";

export type CodebergPreviewTarget = {
  widget?: "codeberg-repos" | "codeberg-stars";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function codebergPreviewElement(
  input: CodebergPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "codeberg-repos";
  switch (widget) {
    case "codeberg-repos":
      return createElement(ListWidget, {
        ...listViewModel(input.payload),
        ...theme,
      });
    case "codeberg-stars":
      return createElement(StatWidget, {
        ...statViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function codebergPreviewNode(
  input: CodebergPreviewTarget,
): Promise<Node> {
  return fromJsx(codebergPreviewElement(input));
}
