import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { uploadsViewModel } from "./widgets/youtube-uploads/view-model.js";
import { UploadsWidget } from "./widgets/youtube-uploads/widget.js";
import { channelViewModel } from "./widgets/youtube-channel/view-model.js";
import { ChannelWidget } from "./widgets/youtube-channel/widget.js";

export type YoutubePreviewTarget = {
  widget?: "youtube-channel" | "youtube-uploads";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function youtubePreviewElement(
  input: YoutubePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "youtube-uploads") {
    return createElement(UploadsWidget, {
      ...uploadsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ChannelWidget, {
    ...channelViewModel(input.payload),
    ...theme,
  });
}

export async function youtubePreviewNode(
  input: YoutubePreviewTarget,
): Promise<Node> {
  return fromJsx(youtubePreviewElement(input));
}
