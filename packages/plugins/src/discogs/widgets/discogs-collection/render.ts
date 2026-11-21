import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { collectionViewModel } from "./view-model.js";
import { CollectionWidget } from "./widget.js";

export async function renderDiscogsCollectionSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = collectionViewModel(input.payload);
  const node = await fromJsx(
    createElement(CollectionWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
