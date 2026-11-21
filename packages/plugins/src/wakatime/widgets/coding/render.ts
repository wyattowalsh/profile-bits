import type { CodingIncludeToken } from "@profile-bits/core";
import type { CodingPayload } from "@profile-bits/integrations";
import { type Node, renderSvg } from "@profile-bits/renderer";
import type { ThemePalette } from "@profile-bits/themes";
import { codingTemplate } from "./template.js";
import { toCodingViewModel } from "./view-model.js";

type CodingCardInput = {
  payload: CodingPayload;
  include: readonly CodingIncludeToken[];
  limit: number;
  theme?: ThemePalette;
};

export function buildCodingCard(input: CodingCardInput): Node {
  const model = toCodingViewModel(input.payload, input.include, input.limit);
  return codingTemplate(model, input.theme);
}

export async function renderCodingSvg(input: CodingCardInput): Promise<string> {
  return renderSvg(buildCodingCard(input));
}
