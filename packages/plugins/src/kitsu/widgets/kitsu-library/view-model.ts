import { kitsuEntries } from "../../../../../integrations/src/kitsu/payload.ts";

export const NO_LIBRARY = "No library";

const LABELS: Readonly<Record<string, string>> = {
  current: "Current",
  completed: "Completed",
  planned: "Planned",
  on_hold: "On hold",
  dropped: "Dropped",
};

const ORDER = [
  "current",
  "completed",
  "planned",
  "on_hold",
  "dropped",
] as const;

export type LibraryPart = { readonly label: string; readonly value: number };

export type LibraryViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; parts: readonly LibraryPart[] };

export function libraryViewModel(payload: unknown): LibraryViewModel {
  const counts = new Map<string, number>();
  for (const entry of kitsuEntries(payload)) {
    counts.set(entry.status, (counts.get(entry.status) ?? 0) + 1);
  }
  const parts: LibraryPart[] = [];
  const seen = new Set<string>();
  for (const status of ORDER) {
    const value = counts.get(status);
    if (value !== undefined && value > 0) {
      parts.push({ label: LABELS[status] ?? status, value });
      seen.add(status);
    }
  }
  for (const [status, value] of counts) {
    if (!seen.has(status) && value > 0) {
      parts.push({ label: status, value });
    }
  }
  if (parts.length < 1) {
    return { empty: true, title: NO_LIBRARY };
  }
  return { empty: false, title: "", parts };
}
