import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { sparkViewModel } from "./widgets/lb-listens/view-model.js";
import { SparkWidget } from "./widgets/lb-listens/widget.js";
import { listViewModel } from "./widgets/lb-tracks/view-model.js";
import { ListWidget } from "./widgets/lb-tracks/widget.js";

export type ListenbrainzPreviewTarget = {
  widget?: "lb-listens" | "lb-tracks";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function listenbrainzPreviewElement(
  input: ListenbrainzPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "lb-listens";
  switch (widget) {
    case "lb-listens":
      return createElement(SparkWidget, {
        ...sparkViewModel(input.payload),
        ...theme,
      });
    case "lb-tracks":
      return createElement(ListWidget, {
        ...listViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function listenbrainzPreviewNode(
  input: ListenbrainzPreviewTarget,
): Promise<Node> {
  return fromJsx(listenbrainzPreviewElement(input));
}
