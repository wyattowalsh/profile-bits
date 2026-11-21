import { stravaTotal } from "../../../../../integrations/src/strava/payload.ts";

export const NO_TOTALS = "No totals";

export type TotalsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; value: number };

export function totalsViewModel(payload: unknown): TotalsViewModel {
  const value = stravaTotal(payload);
  if (value === undefined) {
    return { empty: true, title: NO_TOTALS };
  }
  return { empty: false, title: "", value };
}
