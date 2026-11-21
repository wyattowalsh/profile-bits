import { type RedditPostItem, redditPosts } from "../select-dump.js";

export const NO_POSTS = "No posts";

/** Titles that fit a 480×160 card. The dump array is not truncated. */
export const REDDIT_POSTS_VISIBLE = 5;

export type PostsViewModel = {
  empty: boolean;
  title: string;
  items: readonly RedditPostItem[];
};

export function redditPostsViewModel(payload: unknown): PostsViewModel {
  const posts = redditPosts(payload);
  if (posts.length === 0) {
    return { empty: true, title: NO_POSTS, items: [] };
  }
  return {
    empty: false,
    title: "",
    items: posts.slice(0, REDDIT_POSTS_VISIBLE),
  };
}
