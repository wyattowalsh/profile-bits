import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { s2AuthorViewModel } from "./widgets/s2-author/view-model.js";
import { S2AuthorWidget } from "./widgets/s2-author/widget.js";
import { s2PapersViewModel } from "./widgets/s2-papers/view-model.js";
import { S2PapersWidget } from "./widgets/s2-papers/widget.js";

export type SemanticscholarPreviewTarget = {
  widget?: "s2-author" | "s2-papers";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function semanticscholarPreviewElement(
  input: SemanticscholarPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "s2-papers") {
    return createElement(S2PapersWidget, {
      ...s2PapersViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(S2AuthorWidget, {
    ...s2AuthorViewModel(input.payload),
    ...theme,
  });
}

export async function semanticscholarPreviewNode(
  input: SemanticscholarPreviewTarget,
): Promise<Node> {
  return fromJsx(semanticscholarPreviewElement(input));
}
