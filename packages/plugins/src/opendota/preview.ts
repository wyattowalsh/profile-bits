import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { heroesViewModel } from "./widgets/opendota-heroes/view-model.js";
import { HeroesWidget } from "./widgets/opendota-heroes/widget.js";
import { playerViewModel } from "./widgets/opendota-player/view-model.js";
import { PlayerWidget } from "./widgets/opendota-player/widget.js";

export type OpendotaPreviewTarget = {
  widget?: "opendota-player" | "opendota-heroes";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function opendotaPreviewElement(
  input: OpendotaPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "opendota-heroes") {
    return createElement(HeroesWidget, {
      ...heroesViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(PlayerWidget, {
    ...playerViewModel(input.payload),
    ...theme,
  });
}

export async function opendotaPreviewNode(
  input: OpendotaPreviewTarget,
): Promise<Node> {
  return fromJsx(opendotaPreviewElement(input));
}
