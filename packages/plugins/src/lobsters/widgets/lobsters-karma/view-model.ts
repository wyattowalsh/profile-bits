import { lobstersKarma } from "../select-dump.js";

export const NO_KARMA = "No karma";

export type KarmaViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; karma: number };

export function karmaViewModel(payload: unknown): KarmaViewModel {
  const karma = lobstersKarma(payload);
  if (karma == null) {
    return { empty: true, title: NO_KARMA };
  }
  return { empty: false, title: "", karma };
}
