import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/nuget-downloads/view-model.js";
import { Card as SecondCard } from "./widgets/nuget-downloads/widget.js";
import { viewModel as firstViewModel } from "./widgets/nuget-package/view-model.js";
import { Card as FirstCard } from "./widgets/nuget-package/widget.js";

export type NugetPreviewTarget = {
  widget?: "nuget-package" | "nuget-downloads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function nugetPreviewElement(
  input: NugetPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "nuget-downloads") {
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

export async function nugetPreviewNode(
  input: NugetPreviewTarget,
): Promise<Node> {
  return fromJsx(nugetPreviewElement(input));
}
