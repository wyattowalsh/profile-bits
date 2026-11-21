import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { historyViewModel } from "./view-model.js";
import { HistoryWidget } from "./widget.js";

export async function renderHistorySvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = historyViewModel(input.payload);
  const node = await fromJsx(
    createElement(HistoryWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
