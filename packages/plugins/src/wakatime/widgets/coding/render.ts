import type { CodingIncludeToken } from "@profile-bits/core";
import type { CodingPayload } from "@profile-bits/integrations";
import { fromJsx, renderSvg, type WidgetTheme } from "@profile-bits/renderer";
import { createElement } from "react";
import { toCodingViewModel } from "./view-model.js";
import { CodingWidget } from "./widget.js";

type CodingCardInput = {
  payload: CodingPayload;
  include: readonly CodingIncludeToken[];
  limit: number;
  theme?: WidgetTheme;
};

export function buildCodingCard(input: CodingCardInput) {
  const model = toCodingViewModel(input.payload, input.include, input.limit);
  return fromJsx(
    createElement(CodingWidget, {
      model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
}

export async function renderCodingSvg(input: CodingCardInput): Promise<string> {
  return renderSvg(await buildCodingCard(input));
}
