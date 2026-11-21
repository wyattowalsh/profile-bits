import { cratesDownloads } from "../select-dump.js";

export const NO_DOWNLOADS = "No downloads";

export type DownloadsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function downloadsViewModel(payload: unknown): DownloadsViewModel {
  const selected = cratesDownloads(payload);
  if (selected == null) {
    return { empty: true, title: NO_DOWNLOADS };
  }
  return { empty: false, title: selected.name, values: selected.values };
}
