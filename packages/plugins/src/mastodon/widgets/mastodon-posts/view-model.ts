import { mastodonPosts } from "../../../../../integrations/src/mastodon/payload.ts";

export const EMPTY_TITLE = "No posts data";
export const NO_POSTS = EMPTY_TITLE;

export type PostEvent = { label: string; time?: string };

export type PostsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; events: readonly PostEvent[] };

export function postsViewModel(payload: unknown): PostsViewModel {
  const events = mastodonPosts(payload);
  if (events.length === 0) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", events };
}
