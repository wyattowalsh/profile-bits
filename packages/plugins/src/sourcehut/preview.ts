import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { sourcehutReposViewModel } from "./widgets/sourcehut-repos/view-model.js";
import { SourcehutReposWidget } from "./widgets/sourcehut-repos/widget.js";
import { sourcehutUserViewModel } from "./widgets/sourcehut-user/view-model.js";
import { SourcehutUserWidget } from "./widgets/sourcehut-user/widget.js";

export type SourcehutPreviewTarget = {
  widget?: "sourcehut-user" | "sourcehut-repos";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function sourcehutPreviewElement(
  input: SourcehutPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "sourcehut-repos") {
    return createElement(SourcehutReposWidget, {
      ...sourcehutReposViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(SourcehutUserWidget, {
    ...sourcehutUserViewModel(input.payload),
    ...theme,
  });
}

export async function sourcehutPreviewNode(
  input: SourcehutPreviewTarget,
): Promise<Node> {
  return fromJsx(sourcehutPreviewElement(input));
}
