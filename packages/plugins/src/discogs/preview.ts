import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { collectionViewModel } from "./widgets/discogs-collection/view-model.js";
import { CollectionWidget } from "./widgets/discogs-collection/widget.js";
import { profileViewModel } from "./widgets/discogs-profile/view-model.js";
import { ProfileWidget } from "./widgets/discogs-profile/widget.js";

export type DiscogsPreviewTarget = {
  widget?: "discogs-profile" | "discogs-collection";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function discogsPreviewElement(
  input: DiscogsPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "discogs-collection") {
    return createElement(CollectionWidget, {
      ...collectionViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ProfileWidget, {
    ...profileViewModel(input.payload),
    ...theme,
  });
}

export async function discogsPreviewNode(
  input: DiscogsPreviewTarget,
): Promise<Node> {
  return fromJsx(discogsPreviewElement(input));
}
