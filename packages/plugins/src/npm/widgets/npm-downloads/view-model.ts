import { npmDownloadPoints } from "../select-dump.js";

export const NO_DOWNLOADS = "No download data";

export type DownloadsViewModel = {
  empty: boolean;
  title: string;
  total: number;
  values: readonly number[];
};

export function downloadsViewModel(payload: unknown): DownloadsViewModel {
  const values = npmDownloadPoints(payload);
  if (values.length === 0) {
    return { empty: true, title: NO_DOWNLOADS, total: 0, values: [] };
  }
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return { empty: false, title: "", total, values };
}
