import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { calendarViewModel } from "./widgets/anilist-activity/view-model.js";
import { CalendarWidget } from "./widgets/anilist-activity/widget.js";
import { pieViewModel } from "./widgets/anilist-overview/view-model.js";
import { PieWidget } from "./widgets/anilist-overview/widget.js";

export type AnilistPreviewTarget = {
  widget?: "anilist-overview" | "anilist-activity";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function anilistPreviewElement(
  input: AnilistPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  const widget = input.widget ?? "anilist-overview";
  switch (widget) {
    case "anilist-overview":
      return createElement(PieWidget, {
        ...pieViewModel(input.payload),
        ...theme,
      });
    case "anilist-activity":
      return createElement(CalendarWidget, {
        ...calendarViewModel(input.payload),
        ...theme,
      });
    default: {
      const neverWidget: never = widget;
      return neverWidget;
    }
  }
}

export async function anilistPreviewNode(
  input: AnilistPreviewTarget,
): Promise<Node> {
  return fromJsx(anilistPreviewElement(input));
}
