import type { LanguagesOptions } from "@profile-bits/core";
import {
  fromJsxResult,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { languagesViewModel } from "./view-model.js";
import { LanguagesWidget } from "./widget.js";

export function buildLanguagesCard(input: {
  payload: unknown;
  options?: Partial<LanguagesOptions>;
  theme?: WidgetTheme;
}) {
  const model = languagesViewModel(input.payload, input.options ?? {});
  return fromJsxResult(
    createElement(LanguagesWidget, { ...model, theme: input.theme }),
  );
}

export async function renderLanguagesSvg(
  input: Parameters<typeof buildLanguagesCard>[0],
): Promise<string> {
  return renderSvg((await buildLanguagesCard(input)).node);
}
