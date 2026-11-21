import { type HackernewsStoryRow, hackernewsStories } from "../select-dump.js";

export const NO_STORIES = "No stories";

export type StoryItem = {
  title: string;
  meta?: string;
};

export type StoriesViewModel = {
  empty: boolean;
  title: string;
  items: readonly StoryItem[];
};

function toItem(story: HackernewsStoryRow): StoryItem {
  if (story.score === undefined) {
    return { title: story.title };
  }
  return { title: story.title, meta: String(story.score) };
}

export function storiesViewModel(payload: unknown): StoriesViewModel {
  const items = hackernewsStories(payload).map(toItem);
  if (items.length === 0) {
    return { empty: true, title: NO_STORIES, items: [] };
  }
  return { empty: false, title: "", items };
}
