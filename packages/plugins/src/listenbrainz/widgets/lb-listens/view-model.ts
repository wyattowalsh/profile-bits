import { listenCount } from "../../../../../integrations/src/listenbrainz/payload.ts";

export const EMPTY_TITLE = "No listens data";
export const SERIES_LABEL = "Listens";

export type SparkViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; label: string; values: readonly number[] };

export function sparkViewModel(payload: unknown): SparkViewModel {
  const value = listenCount(payload);
  if (value === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", label: SERIES_LABEL, values: [value] };
}
