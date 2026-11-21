import { type BlueskyPostRow, blueskyPosts } from "../select-dump.js";

export const NO_POSTS = "No posts";

export type PostItem = {
  title: string;
  meta?: string;
  time?: string;
};

export type PostsViewModel = {
  empty: boolean;
  title: string;
  items: readonly PostItem[];
};

function toItem(post: BlueskyPostRow): PostItem {
  const item: PostItem = { title: post.text };
  if (post.likeCount !== undefined) {
    item.meta = String(post.likeCount);
  }
  if (post.createdAt !== undefined) {
    item.time = post.createdAt;
  }
  return item;
}

export function postsViewModel(payload: unknown): PostsViewModel {
  const items = blueskyPosts(payload).map(toItem);
  if (items.length === 0) {
    return { empty: true, title: NO_POSTS, items: [] };
  }
  return { empty: false, title: "", items };
}
