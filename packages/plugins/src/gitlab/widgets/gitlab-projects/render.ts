import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { projectsViewModel } from "./view-model.js";
import { ProjectsWidget } from "./widget.js";

export async function renderProjectsSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = projectsViewModel(input.payload);
  const node = await fromJsx(
    createElement(ProjectsWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
