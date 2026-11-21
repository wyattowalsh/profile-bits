import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { artistsViewModel } from "./widgets/lastfm-artists/view-model.js";
import { ArtistsWidget } from "./widgets/lastfm-artists/widget.js";
import { scrobblesViewModel } from "./widgets/lastfm-scrobbles/view-model.js";
import { ScrobblesWidget } from "./widgets/lastfm-scrobbles/widget.js";

export type LastfmPreviewTarget = {
  widget?: "lastfm-scrobbles" | "lastfm-artists";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function lastfmPreviewElement(
  input: LastfmPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "lastfm-artists") {
    return createElement(ArtistsWidget, {
      ...artistsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ScrobblesWidget, {
    ...scrobblesViewModel(input.payload),
    ...theme,
  });
}

export async function lastfmPreviewNode(
  input: LastfmPreviewTarget,
): Promise<Node> {
  return fromJsx(lastfmPreviewElement(input));
}
