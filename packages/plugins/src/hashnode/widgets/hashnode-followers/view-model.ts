import { hashnodeFollowers } from "../../../../../integrations/src/hashnode/payload.ts";

export const EMPTY_TITLE = "No followers data";
export const STAT_LABEL = "Followers";

export type StatViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; label: string; value: number };

export function statViewModel(payload: unknown): StatViewModel {
  const value = hashnodeFollowers(payload);
  if (value === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", label: STAT_LABEL, value };
}
