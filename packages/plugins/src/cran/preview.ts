import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/cran-downloads/view-model.js";
import { Card as SecondCard } from "./widgets/cran-downloads/widget.js";
import { viewModel as firstViewModel } from "./widgets/cran-package/view-model.js";
import { Card as FirstCard } from "./widgets/cran-package/widget.js";

export type CranPreviewTarget = {
  widget?: "cran-package" | "cran-downloads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function cranPreviewElement(
  input: CranPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "cran-downloads") {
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

export async function cranPreviewNode(
  input: CranPreviewTarget,
): Promise<Node> {
  return fromJsx(cranPreviewElement(input));
}
