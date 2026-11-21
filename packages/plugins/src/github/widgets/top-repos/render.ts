import type { TopReposOptions } from "@profile-bits/core";
import {
  fromJsxResult,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { topReposViewModel } from "./view-model.js";
import { TopReposWidget } from "./widget.js";

export function buildTopReposCard(input: {
  payload: unknown;
  options?: Partial<TopReposOptions>;
  theme?: WidgetTheme;
}) {
  const model = topReposViewModel(input.payload, input.options ?? {});
  return fromJsxResult(
    createElement(TopReposWidget, {
      items: model.items,
      empty: model.empty,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
}

export async function renderTopReposSvg(
  input: Parameters<typeof buildTopReposCard>[0],
): Promise<string> {
  return renderSvg((await buildTopReposCard(input)).node);
}
