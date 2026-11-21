import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { playerViewModel } from "./widgets/scoresaber-player/view-model.js";
import { PlayerWidget } from "./widgets/scoresaber-player/widget.js";
import { scoresViewModel } from "./widgets/scoresaber-scores/view-model.js";
import { ScoresWidget } from "./widgets/scoresaber-scores/widget.js";

export type ScoresaberPreviewTarget = {
  widget?: "scoresaber-player" | "scoresaber-scores";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function scoresaberPreviewElement(
  input: ScoresaberPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "scoresaber-scores") {
    return createElement(ScoresWidget, {
      ...scoresViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(PlayerWidget, {
    ...playerViewModel(input.payload),
    ...theme,
  });
}

export async function scoresaberPreviewNode(
  input: ScoresaberPreviewTarget,
): Promise<Node> {
  return fromJsx(scoresaberPreviewElement(input));
}
