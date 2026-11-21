import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/rubygems-downloads/view-model.js";
import { Card as SecondCard } from "./widgets/rubygems-downloads/widget.js";
import { viewModel as firstViewModel } from "./widgets/rubygems-gem/view-model.js";
import { Card as FirstCard } from "./widgets/rubygems-gem/widget.js";

export type RubygemsPreviewTarget = {
  widget?: "rubygems-gem" | "rubygems-downloads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function rubygemsPreviewElement(
  input: RubygemsPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "rubygems-downloads") {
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

export async function rubygemsPreviewNode(
  input: RubygemsPreviewTarget,
): Promise<Node> {
  return fromJsx(rubygemsPreviewElement(input));
}
