import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { eventsViewModel } from "./widgets/ctftime-events/view-model.js";
import { EventsWidget } from "./widgets/ctftime-events/widget.js";
import { userViewModel } from "./widgets/ctftime-user/view-model.js";
import { UserWidget } from "./widgets/ctftime-user/widget.js";

export type CtftimePreviewTarget = {
  widget?: "ctftime-user" | "ctftime-events";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function ctftimePreviewElement(
  input: CtftimePreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "ctftime-events") {
    return createElement(EventsWidget, {
      ...eventsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(UserWidget, {
    ...userViewModel(input.payload),
    ...theme,
  });
}

export async function ctftimePreviewNode(
  input: CtftimePreviewTarget,
): Promise<Node> {
  return fromJsx(ctftimePreviewElement(input));
}
