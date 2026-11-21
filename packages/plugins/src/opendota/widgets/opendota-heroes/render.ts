import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { heroesViewModel } from "./view-model.js";
import { HeroesWidget } from "./widget.js";

export async function renderOpendotaHeroesSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = heroesViewModel(input.payload);
  const node = await fromJsx(
    createElement(HeroesWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
