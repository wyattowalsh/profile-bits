import { type KarmaRow, karmaRows } from "../select-dump.js";

export const NO_KARMA = "No karma";

export type KarmaViewModel = {
  empty: boolean;
  title: string;
  rows: readonly KarmaRow[];
};

export function redditKarmaViewModel(payload: unknown): KarmaViewModel {
  const rows = karmaRows(payload);
  if (rows.length === 0) {
    return { empty: true, title: NO_KARMA, rows: [] };
  }
  return { empty: false, title: "", rows };
}
