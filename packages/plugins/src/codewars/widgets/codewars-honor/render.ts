import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { honorViewModel } from "./view-model.js";
import { HonorWidget } from "./widget.js";

export async function buildHonorCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = honorViewModel(input.payload);
  const node = await fromJsx(
    createElement(HonorWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderHonorSvg(
  input: Parameters<typeof buildHonorCard>[0],
): Promise<string> {
  return renderSvg(await buildHonorCard(input));
}
