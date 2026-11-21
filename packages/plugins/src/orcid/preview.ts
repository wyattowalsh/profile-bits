import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { orcidPersonViewModel } from "./widgets/orcid-person/view-model.js";
import { OrcidPersonWidget } from "./widgets/orcid-person/widget.js";
import { orcidWorksViewModel } from "./widgets/orcid-works/view-model.js";
import { OrcidWorksWidget } from "./widgets/orcid-works/widget.js";

export type OrcidPreviewTarget = {
  widget?: "orcid-person" | "orcid-works";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function orcidPreviewElement(input: OrcidPreviewTarget): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "orcid-works") {
    return createElement(OrcidWorksWidget, {
      ...orcidWorksViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(OrcidPersonWidget, {
    ...orcidPersonViewModel(input.payload),
    ...theme,
  });
}

export async function orcidPreviewNode(
  input: OrcidPreviewTarget,
): Promise<Node> {
  return fromJsx(orcidPreviewElement(input));
}
