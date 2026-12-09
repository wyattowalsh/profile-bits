import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as firstViewModel } from "./widgets/modrinth-project/view-model.js";
import { Card as FirstCard } from "./widgets/modrinth-project/widget.js";
import { viewModel as secondViewModel } from "./widgets/modrinth-versions/view-model.js";
import { Card as SecondCard } from "./widgets/modrinth-versions/widget.js";

export type ModrinthPreviewTarget = {
  widget?: "modrinth-project" | "modrinth-versions";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function modrinthPreviewElement(
  input: ModrinthPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "modrinth-versions") {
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

export async function modrinthPreviewNode(
  input: ModrinthPreviewTarget,
): Promise<Node> {
  return fromJsx(modrinthPreviewElement(input));
}
