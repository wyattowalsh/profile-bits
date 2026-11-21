import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { contestsViewModel } from "./widgets/codeforces-contests/view-model.js";
import { ContestsWidget } from "./widgets/codeforces-contests/widget.js";
import { ratingViewModel } from "./widgets/codeforces-rating/view-model.js";
import { RatingWidget } from "./widgets/codeforces-rating/widget.js";

export type CodeforcesPreviewTarget = {
  widget?: "codeforces-rating" | "codeforces-contests";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function codeforcesPreviewElement(
  input: CodeforcesPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "codeforces-contests") {
    return createElement(ContestsWidget, {
      ...contestsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(RatingWidget, {
    ...ratingViewModel(input.payload),
    ...theme,
  });
}

export async function codeforcesPreviewNode(
  input: CodeforcesPreviewTarget,
): Promise<Node> {
  return fromJsx(codeforcesPreviewElement(input));
}
