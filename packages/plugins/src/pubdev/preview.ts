import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/pub-score/view-model.js";
import { Card as SecondCard } from "./widgets/pub-score/widget.js";
import { viewModel as firstViewModel } from "./widgets/pub-package/view-model.js";
import { Card as FirstCard } from "./widgets/pub-package/widget.js";

export type PubdevPreviewTarget = {
  widget?: "pub-package" | "pub-score";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function pubdevPreviewElement(
  input: PubdevPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "pub-score") {
    return createElement(SecondCard, {
      ...secondViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(FirstCard, {
    ...firstViewModel(input.payload),
    ...theme,
  });
}

export async function pubdevPreviewNode(
  input: PubdevPreviewTarget,
): Promise<Node> {
  return fromJsx(pubdevPreviewElement(input));
}
