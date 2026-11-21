import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { citationsViewModel } from "./widgets/openalex-citations/view-model.js";
import { CitationsWidget } from "./widgets/openalex-citations/widget.js";
import { worksViewModel } from "./widgets/openalex-works/view-model.js";
import { WorksWidget } from "./widgets/openalex-works/widget.js";

export type OpenalexPreviewTarget = {
  widget?: "openalex-works" | "openalex-citations";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function openalexPreviewElement(
  input: OpenalexPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "openalex-citations") {
    return createElement(CitationsWidget, {
      ...citationsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(WorksWidget, {
    ...worksViewModel(input.payload),
    ...theme,
  });
}

export async function openalexPreviewNode(
  input: OpenalexPreviewTarget,
): Promise<Node> {
  return fromJsx(openalexPreviewElement(input));
}
