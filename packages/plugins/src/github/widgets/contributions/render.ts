import type { ContributionsOptions } from "@profile-bits/core";
import {
  fromJsxResult,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { contributionsViewModel } from "./view-model.js";
import { ContributionsWidget } from "./widget.js";

export function buildContributionsCard(input: {
  payload: unknown;
  options?: Partial<ContributionsOptions>;
  theme?: WidgetTheme;
}) {
  const model = contributionsViewModel(input.payload);
  return fromJsxResult(
    createElement(ContributionsWidget, { ...model, theme: input.theme }),
  );
}

export async function renderContributionsSvg(
  input: Parameters<typeof buildContributionsCard>[0],
): Promise<string> {
  return renderSvg((await buildContributionsCard(input)).node);
}
