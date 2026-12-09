import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { libraryViewModel } from "./widgets/kitsu-library/view-model.js";
import { LibraryWidget } from "./widgets/kitsu-library/widget.js";
import { userViewModel } from "./widgets/kitsu-user/view-model.js";
import { UserWidget } from "./widgets/kitsu-user/widget.js";

export type KitsuPreviewTarget = {
  widget?: "kitsu-user" | "kitsu-library";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function kitsuPreviewElement(input: KitsuPreviewTarget): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "kitsu-library") {
    return createElement(LibraryWidget, {
      ...libraryViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(UserWidget, {
    ...userViewModel(input.payload),
    ...theme,
  });
}

export async function kitsuPreviewNode(
  input: KitsuPreviewTarget,
): Promise<Node> {
  return fromJsx(kitsuPreviewElement(input));
}
