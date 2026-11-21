import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { libraryViewModel } from "./view-model.js";
import { LibraryWidget } from "./widget.js";

export async function renderKitsuLibrarySvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = libraryViewModel(input.payload);
  const node = await fromJsx(
    createElement(LibraryWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
