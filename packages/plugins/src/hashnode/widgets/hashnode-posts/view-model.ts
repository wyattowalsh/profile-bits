import { hashnodePosts } from "../../../../../integrations/src/hashnode/payload.ts";

export const EMPTY_TITLE = "No posts data";

export type ListRow = { title: string; meta?: string };

export type ListViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly ListRow[] };

export function listViewModel(payload: unknown): ListViewModel {
  const items = hashnodePosts(payload);
  if (items.length === 0) {
    return { empty: true, title: EMPTY_TITLE };
  }
  return { empty: false, title: "", items };
}
