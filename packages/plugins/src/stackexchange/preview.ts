import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { answersViewModel } from "./widgets/stack-answers/view-model.js";
import { AnswersWidget } from "./widgets/stack-answers/widget.js";
import { reputationViewModel } from "./widgets/stack-reputation/view-model.js";
import { ReputationWidget } from "./widgets/stack-reputation/widget.js";

export type StackexchangePreviewTarget = {
  widget?: "stack-reputation" | "stack-answers";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function stackexchangePreviewElement(
  input: StackexchangePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "stack-answers") {
    return createElement(AnswersWidget, {
      ...answersViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ReputationWidget, {
    ...reputationViewModel(input.payload),
    ...theme,
  });
}

export async function stackexchangePreviewNode(
  input: StackexchangePreviewTarget,
): Promise<Node> {
  return fromJsx(stackexchangePreviewElement(input));
}
