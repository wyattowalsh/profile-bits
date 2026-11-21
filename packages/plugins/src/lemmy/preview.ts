import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { profileViewModel } from "./widgets/lemmy-profile/view-model.js";
import { ProfileWidget } from "./widgets/lemmy-profile/widget.js";
import { postsViewModel } from "./widgets/lemmy-posts/view-model.js";
import { PostsWidget } from "./widgets/lemmy-posts/widget.js";

export type LemmyPreviewTarget = {
  widget?: "lemmy-profile" | "lemmy-posts";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function lemmyPreviewElement(
  input: LemmyPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "lemmy-profile";
  switch (widget) {
    case "lemmy-profile":
      return createElement(ProfileWidget, {
        ...profileViewModel(input.payload),
        ...theme,
      });
    case "lemmy-posts":
      return createElement(PostsWidget, {
        ...postsViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function lemmyPreviewNode(
  input: LemmyPreviewTarget,
): Promise<Node> {
  return fromJsx(lemmyPreviewElement(input));
}
