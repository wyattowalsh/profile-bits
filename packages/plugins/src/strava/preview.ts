import type { Node, WidgetTheme } from "@profile-bits/renderer";
import { fromJsx } from "@profile-bits/renderer";
import { createElement, type ReactElement } from "react";
import { totalsViewModel } from "./widgets/strava-totals/view-model.js";
import { TotalsWidget } from "./widgets/strava-totals/widget.js";
import { activitiesViewModel } from "./widgets/strava-activities/view-model.js";
import { ActivitiesWidget } from "./widgets/strava-activities/widget.js";

export type StravaPreviewTarget = {
  widget?: "strava-activities" | "strava-totals";
  theme?: WidgetTheme;
  payload?: unknown;
};

export function stravaPreviewElement(
  input: StravaPreviewTarget,
): ReactElement {
  const theme = input.theme === undefined ? {} : { theme: input.theme };
  if (input.widget === "strava-totals") {
    return createElement(TotalsWidget, {
      ...totalsViewModel(input.payload),
      ...theme,
    });
  }
  return createElement(ActivitiesWidget, {
    ...activitiesViewModel(input.payload),
    ...theme,
  });
}

export async function stravaPreviewNode(
  input: StravaPreviewTarget,
): Promise<Node> {
  return fromJsx(stravaPreviewElement(input));
}
