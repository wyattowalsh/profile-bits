import { anilistParts } from "../../../../../integrations/src/anilist/payload.ts";

export const EMPTY_TITLE = "No overview data";

export type PieSlice = { label: string; value: number };

export type PieViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; parts: readonly PieSlice[] };

export function pieViewModel(payload: unknown): PieViewModel {
  const parts = anilistParts(payload);
  if (parts == null || parts.length === 0) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", parts };
}
