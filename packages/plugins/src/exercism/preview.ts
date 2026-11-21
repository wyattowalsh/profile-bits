import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { profileViewModel } from "./widgets/exercism-profile/view-model.js";
import { ProfileWidget } from "./widgets/exercism-profile/widget.js";
import { tracksViewModel } from "./widgets/exercism-tracks/view-model.js";
import { TracksWidget } from "./widgets/exercism-tracks/widget.js";

export type ExercismPreviewTarget = {
  widget?: "exercism-profile" | "exercism-tracks";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function exercismPreviewElement(
  input: ExercismPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "exercism-tracks") {
    return createElement(TracksWidget, {
      ...tracksViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ProfileWidget, {
    ...profileViewModel(input.payload),
    ...theme,
  });
}

export async function exercismPreviewNode(
  input: ExercismPreviewTarget,
): Promise<Node> {
  return fromJsx(exercismPreviewElement(input));
}
