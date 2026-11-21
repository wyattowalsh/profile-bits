import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { listViewModel } from "./widgets/hashnode-posts/view-model.js";
import { ListWidget } from "./widgets/hashnode-posts/widget.js";
import { statViewModel } from "./widgets/hashnode-followers/view-model.js";
import { StatWidget } from "./widgets/hashnode-followers/widget.js";

export type HashnodePreviewTarget = {
  widget?: "hashnode-posts" | "hashnode-followers";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function hashnodePreviewElement(
  input: HashnodePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "hashnode-posts";
  switch (widget) {
    case "hashnode-posts":
      return createElement(ListWidget, {
        ...listViewModel(input.payload),
        ...theme,
      });
    case "hashnode-followers":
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

export async function hashnodePreviewNode(
  input: HashnodePreviewTarget,
): Promise<Node> {
  return fromJsx(hashnodePreviewElement(input));
}
