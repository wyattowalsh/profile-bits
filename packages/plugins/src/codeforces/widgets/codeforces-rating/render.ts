import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { ratingViewModel } from "./view-model.js";
import { RatingWidget } from "./widget.js";

export async function buildRatingCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = ratingViewModel(input.payload);
  const node = await fromJsx(
    createElement(RatingWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderRatingSvg(
  input: Parameters<typeof buildRatingCard>[0],
): Promise<string> {
  return renderSvg(await buildRatingCard(input));
}
