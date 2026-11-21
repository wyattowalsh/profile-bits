import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { historyViewModel } from "./widgets/atcoder-history/view-model.js";
import { HistoryWidget } from "./widgets/atcoder-history/widget.js";
import { ratingViewModel } from "./widgets/atcoder-rating/view-model.js";
import { RatingWidget } from "./widgets/atcoder-rating/widget.js";

export type AtcoderPreviewTarget = {
  widget?: "atcoder-rating" | "atcoder-history";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function atcoderPreviewElement(
  input: AtcoderPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "atcoder-history") {
    return createElement(HistoryWidget, {
      ...historyViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(RatingWidget, {
    ...ratingViewModel(input.payload),
    ...theme,
  });
}

export async function atcoderPreviewNode(
  input: AtcoderPreviewTarget,
): Promise<Node> {
  return fromJsx(atcoderPreviewElement(input));
}
