import { hackernewsKarma } from "../select-dump.js";

export const NO_KARMA = "No karma";

export type KarmaViewModel = {
  empty: boolean;
  title: string;
  user?: string;
  karma?: number;
};

export function karmaViewModel(payload: unknown): KarmaViewModel {
  const user = hackernewsKarma(payload);
  if (user == null) {
    return { empty: true, title: NO_KARMA };
  }
  return { empty: false, title: "", user: user.id, karma: user.karma };
}
