import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { kataViewModel } from "./view-model.js";
import { KataWidget } from "./widget.js";

export async function buildKataCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = kataViewModel(input.payload);
  const node = await fromJsx(
    createElement(KataWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderKataSvg(
  input: Parameters<typeof buildKataCard>[0],
): Promise<string> {
  return renderSvg(await buildKataCard(input));
}
