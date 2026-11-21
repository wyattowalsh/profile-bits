import { devtoReactions } from "../select-dump.js";

export const NO_REACTIONS = "No reactions";

export type ReactionsViewModel = {
  empty: boolean;
  title: string;
  user?: string;
  reactions?: number;
};

export function reactionsViewModel(payload: unknown): ReactionsViewModel {
  const summary = devtoReactions(payload);
  if (summary == null) {
    return { empty: true, title: NO_REACTIONS };
  }
  return {
    empty: false,
    title: "",
    user: summary.username,
    reactions: summary.reactions,
  };
}
