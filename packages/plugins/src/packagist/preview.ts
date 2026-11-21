import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/packagist-downloads/view-model.js";
import { Card as SecondCard } from "./widgets/packagist-downloads/widget.js";
import { viewModel as firstViewModel } from "./widgets/packagist-package/view-model.js";
import { Card as FirstCard } from "./widgets/packagist-package/widget.js";

export type PackagistPreviewTarget = {
  widget?: "packagist-package" | "packagist-downloads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function packagistPreviewElement(
  input: PackagistPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "packagist-downloads") {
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

export async function packagistPreviewNode(
  input: PackagistPreviewTarget,
): Promise<Node> {
  return fromJsx(packagistPreviewElement(input));
}
