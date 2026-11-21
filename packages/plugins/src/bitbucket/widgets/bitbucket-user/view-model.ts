import { bitbucketUser } from "../../../../../integrations/src/bitbucket/payload.ts";

export const EMPTY_SENTENCE = "No user";

export type CardModel =
  | { empty: true; title: string }
  | { empty: false; name: string; avatar?: string };

export function viewModel(payload: unknown): CardModel {
  const selected = bitbucketUser(payload);
  if (selected == null) {
    return { empty: true, title: EMPTY_SENTENCE };
  }
  if (selected.avatar === undefined) {
    return { empty: false, name: selected.name };
  }
  return { empty: false, name: selected.name, avatar: selected.avatar };
}
