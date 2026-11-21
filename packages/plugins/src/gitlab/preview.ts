import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { activityViewModel } from "./widgets/gitlab-activity/view-model.js";
import { ActivityWidget } from "./widgets/gitlab-activity/widget.js";
import { projectsViewModel } from "./widgets/gitlab-projects/view-model.js";
import { ProjectsWidget } from "./widgets/gitlab-projects/widget.js";

export type GitlabPreviewTarget = {
  widget?: "gitlab-projects" | "gitlab-activity";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function gitlabPreviewElement(
  input: GitlabPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "gitlab-activity") {
    return createElement(ActivityWidget, {
      ...activityViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ProjectsWidget, {
    ...projectsViewModel(input.payload),
    ...theme,
  });
}

export async function gitlabPreviewNode(
  input: GitlabPreviewTarget,
): Promise<Node> {
  return fromJsx(gitlabPreviewElement(input));
}
