import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { projectViewModel } from "./view-model.js";
import { ProjectWidget } from "./widget.js";

export async function buildProjectCard(input: {
  payload: unknown;
  theme?: WidgetTheme;
}) {
  const model = projectViewModel(input.payload);
  const node = await fromJsx(
    createElement(ProjectWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return node;
}

export async function renderProjectSvg(
  input: Parameters<typeof buildProjectCard>[0],
): Promise<string> {
  return renderSvg(await buildProjectCard(input));
}
