import { stravaDistances } from "../../../../../integrations/src/strava/payload.ts";

export const NO_ACTIVITIES = "No activities";

export type ActivitiesViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function activitiesViewModel(payload: unknown): ActivitiesViewModel {
  const values = stravaDistances(payload);
  if (values === undefined || values.length < 1) {
    return { empty: true, title: NO_ACTIVITIES };
  }
  return { empty: false, title: "", values };
}
