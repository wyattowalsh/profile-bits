import { codebergStars } from "../../../../../integrations/src/codeberg/payload.ts";

export const EMPTY_TITLE = "No stars data";
export const STAT_LABEL = "Stars";

export type StatViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; label: string; value: number };

export function statViewModel(payload: unknown): StatViewModel {
  const value = codebergStars(payload);
  if (value === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", label: STAT_LABEL, value };
}
