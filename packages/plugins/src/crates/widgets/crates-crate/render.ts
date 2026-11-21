import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { crateViewModel } from "./view-model.js";
import { CrateWidget } from "./widget.js";

export async function buildCrateCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = crateViewModel(input.payload);
  const node = await fromJsx(
    createElement(CrateWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderCrateSvg(
  input: Parameters<typeof buildCrateCard>[0],
): Promise<string> {
  return renderSvg(await buildCrateCard(input));
}
