import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { viewModel as secondViewModel } from "./widgets/bitbucket-repos/view-model.js";
import { Card as SecondCard } from "./widgets/bitbucket-repos/widget.js";
import { viewModel as firstViewModel } from "./widgets/bitbucket-user/view-model.js";
import { Card as FirstCard } from "./widgets/bitbucket-user/widget.js";

export type BitbucketPreviewTarget = {
  widget?: "bitbucket-user" | "bitbucket-repos";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function bitbucketPreviewElement(
  input: BitbucketPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "bitbucket-repos") {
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

export async function bitbucketPreviewNode(
  input: BitbucketPreviewTarget,
): Promise<Node> {
  return fromJsx(bitbucketPreviewElement(input));
}
