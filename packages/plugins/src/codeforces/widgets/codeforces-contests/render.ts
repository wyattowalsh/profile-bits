import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { contestsViewModel } from "./view-model.js";
import { ContestsWidget } from "./widget.js";

export async function buildContestsCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = contestsViewModel(input.payload);
  const node = await fromJsx(
    createElement(ContestsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderContestsSvg(
  input: Parameters<typeof buildContestsCard>[0],
): Promise<string> {
  return renderSvg(await buildContestsCard(input));
}
