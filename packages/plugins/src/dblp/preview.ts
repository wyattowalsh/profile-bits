import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { dblpAuthorViewModel } from "./widgets/dblp-author/view-model.js";
import { DblpAuthorWidget } from "./widgets/dblp-author/widget.js";
import { dblpPubsViewModel } from "./widgets/dblp-pubs/view-model.js";
import { DblpPubsWidget } from "./widgets/dblp-pubs/widget.js";

export type DblpPreviewTarget = {
  widget?: "dblp-author" | "dblp-pubs";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function dblpPreviewElement(input: DblpPreviewTarget): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "dblp-pubs") {
    return createElement(DblpPubsWidget, {
      ...dblpPubsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(DblpAuthorWidget, {
    ...dblpAuthorViewModel(input.payload),
    ...theme,
  });
}

export async function dblpPreviewNode(input: DblpPreviewTarget): Promise<Node> {
  return fromJsx(dblpPreviewElement(input));
}
