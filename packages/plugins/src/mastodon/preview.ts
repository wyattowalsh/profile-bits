import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { profileViewModel } from "./widgets/mastodon-profile/view-model.js";
import { ProfileWidget } from "./widgets/mastodon-profile/widget.js";
import { postsViewModel } from "./widgets/mastodon-posts/view-model.js";
import { PostsWidget } from "./widgets/mastodon-posts/widget.js";

export type MastodonPreviewTarget = {
  widget?: "mastodon-profile" | "mastodon-posts";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function mastodonPreviewElement(
  input: MastodonPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "mastodon-profile";
  switch (widget) {
    case "mastodon-profile":
      return createElement(ProfileWidget, {
        ...profileViewModel(input.payload),
        ...theme,
      });
    case "mastodon-posts":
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

export async function mastodonPreviewNode(
  input: MastodonPreviewTarget,
): Promise<Node> {
  return fromJsx(mastodonPreviewElement(input));
}
