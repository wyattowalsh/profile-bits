import { type DownloadPeriod, pypiDownloads } from "../select-dump.js";

export const NO_DOWNLOADS = "No downloads";

export type DownloadsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; periods: readonly DownloadPeriod[] };

export function downloadsViewModel(payload: unknown): DownloadsViewModel {
  const selected = pypiDownloads(payload);
  if (selected == null) {
    return { empty: true, title: NO_DOWNLOADS };
  }
  return { empty: false, title: selected.name, periods: selected.periods };
}
