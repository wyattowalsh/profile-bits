import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { artistViewModel } from "./widgets/musicbrainz-artist/view-model.js";
import { ArtistWidget } from "./widgets/musicbrainz-artist/widget.js";
import { releasesViewModel } from "./widgets/musicbrainz-releases/view-model.js";
import { ReleasesWidget } from "./widgets/musicbrainz-releases/widget.js";

export type MusicbrainzPreviewTarget = {
  widget?: "musicbrainz-artist" | "musicbrainz-releases";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function musicbrainzPreviewElement(
  input: MusicbrainzPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "musicbrainz-releases") {
    return createElement(ReleasesWidget, {
      ...releasesViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ArtistWidget, {
    ...artistViewModel(input.payload),
    ...theme,
  });
}

export async function musicbrainzPreviewNode(
  input: MusicbrainzPreviewTarget,
): Promise<Node> {
  return fromJsx(musicbrainzPreviewElement(input));
}
