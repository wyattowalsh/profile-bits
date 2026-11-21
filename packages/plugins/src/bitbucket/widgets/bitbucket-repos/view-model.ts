import { bitbucketRepos } from "../../../../../integrations/src/bitbucket/payload.ts";

export const EMPTY_SENTENCE = "No repositories";

export type CardItem = { title: string; meta?: string };

export type CardModel =
  | { empty: true; title: string }
  | { empty: false; heading: string; items: readonly CardItem[] };

export function viewModel(payload: unknown): CardModel {
  const selected = bitbucketRepos(payload);
  if (selected == null) {
    return { empty: true, title: EMPTY_SENTENCE };
  }
  const items = selected.items.map((item) => {
    if (item.meta === undefined) {
      return { title: item.title };
    }
    return { title: item.title, meta: item.meta };
  });
  return { empty: false, heading: selected.heading, items };
}
