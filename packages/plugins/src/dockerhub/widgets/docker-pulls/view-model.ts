import { dockerPulls } from "../../../../../integrations/src/dockerhub/payload.ts";

export const EMPTY_TITLE = "No pulls data";
export const SERIES_LABEL = "Pulls";

export type SparkViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; label: string; values: readonly number[] };

export function sparkViewModel(payload: unknown): SparkViewModel {
  const value = dockerPulls(payload);
  if (value === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", label: SERIES_LABEL, values: [value] };
}
