import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { ringViewModel } from "./widgets/hf-likes/view-model.js";
import { RingWidget } from "./widgets/hf-likes/widget.js";
import { listViewModel } from "./widgets/hf-models/view-model.js";
import { ListWidget } from "./widgets/hf-models/widget.js";

export type HuggingfacePreviewTarget = {
  widget?: "hf-models" | "hf-likes";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function huggingfacePreviewElement(
  input: HuggingfacePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "hf-models";
  switch (widget) {
    case "hf-models":
      return createElement(ListWidget, {
        ...listViewModel(input.payload),
        ...theme,
      });
    case "hf-likes":
      return createElement(RingWidget, {
        ...ringViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function huggingfacePreviewNode(
  input: HuggingfacePreviewTarget,
): Promise<Node> {
  return fromJsx(huggingfacePreviewElement(input));
}
