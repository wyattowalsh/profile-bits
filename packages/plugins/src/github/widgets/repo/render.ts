import type { RepoOptions } from "@profile-bits/core";
import {
  fromJsxResult,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { repoViewModel } from "./view-model.js";
import { RepoWidget } from "./widget.js";

export function buildRepoCard(input: {
  payload: unknown;
  options?: Partial<RepoOptions>;
  theme?: WidgetTheme;
}) {
  const model = repoViewModel(input.payload, input.options ?? {});
  return fromJsxResult(
    createElement(RepoWidget, { ...model, theme: input.theme }),
  );
}

export async function renderRepoSvg(
  input: Parameters<typeof buildRepoCard>[0],
): Promise<string> {
  return renderSvg((await buildRepoCard(input)).node);
}
