import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { sourcehutReposViewModel } from "./view-model.js";
import { SourcehutReposWidget } from "./widget.js";

export async function renderSourcehutReposSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = sourcehutReposViewModel(input.payload);
  const node = await fromJsx(
    createElement(SourcehutReposWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
