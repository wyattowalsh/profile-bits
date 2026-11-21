import { type LobstersListItem, lobstersStories } from "../select-dump.js";

export const NO_STORIES = "No stories";

export type StoriesViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      kind: "quote";
      text: string;
      attribution: string;
    }
  | {
      empty: false;
      title: string;
      kind: "list";
      items: readonly LobstersListItem[];
    };

export function storiesViewModel(payload: unknown): StoriesViewModel {
  const stories = lobstersStories(payload);
  if (stories == null) {
    return { empty: true, title: NO_STORIES };
  }
  if (stories.kind === "quote") {
    return {
      empty: false,
      title: "",
      kind: "quote",
      text: stories.text,
      attribution: stories.attribution,
    };
  }
  return { empty: false, title: "", kind: "list", items: stories.items };
}
