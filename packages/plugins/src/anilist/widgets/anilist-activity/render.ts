import {
  assertTakumiTree,
  fromJsx,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { calendarViewModel } from "./view-model.js";
import { CalendarWidget } from "./widget.js";

export async function renderCalendarSvg(input: {
  payload: unknown;
  theme?: WidgetTheme;
}): Promise<string> {
  const model = calendarViewModel(input.payload);
  const node = await fromJsx(
    createElement(CalendarWidget, {
      ...model,
      ...(input.theme === undefined ? {} : { theme: input.theme }),
    }),
  );
  assertTakumiTree(node);
  return renderSvg(node);
}
