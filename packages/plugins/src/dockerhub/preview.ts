import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { sparkViewModel } from "./widgets/docker-pulls/view-model.js";
import { SparkWidget } from "./widgets/docker-pulls/widget.js";
import { repoViewModel } from "./widgets/docker-repo/view-model.js";
import { RepoWidget } from "./widgets/docker-repo/widget.js";

export type DockerhubPreviewTarget = {
  widget?: "docker-pulls" | "docker-repo";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function dockerhubPreviewElement(
  input: DockerhubPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "docker-pulls";
  switch (widget) {
    case "docker-pulls":
      return createElement(SparkWidget, {
        ...sparkViewModel(input.payload),
        ...theme,
      });
    case "docker-repo":
      return createElement(RepoWidget, {
        ...repoViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function dockerhubPreviewNode(
  input: DockerhubPreviewTarget,
): Promise<Node> {
  return fromJsx(dockerhubPreviewElement(input));
}
