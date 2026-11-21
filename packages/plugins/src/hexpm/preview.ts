import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/hex-downloads/view-model.js";
import { Card as SecondCard } from "./widgets/hex-downloads/widget.js";
import { viewModel as firstViewModel } from "./widgets/hex-package/view-model.js";
import { Card as FirstCard } from "./widgets/hex-package/widget.js";

export type HexpmPreviewTarget = {
  widget?: "hex-package" | "hex-downloads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function hexpmPreviewElement(
  input: HexpmPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "hex-downloads") {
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

export async function hexpmPreviewNode(
  input: HexpmPreviewTarget,
): Promise<Node> {
  return fromJsx(hexpmPreviewElement(input));
}
