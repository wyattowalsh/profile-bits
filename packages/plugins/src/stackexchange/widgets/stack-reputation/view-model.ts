import { stackUser } from "../../../../../integrations/src/stackexchange/payload.ts";

export const NO_REPUTATION = "No reputation";

export type ReputationViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; value: number };

export function reputationViewModel(payload: unknown): ReputationViewModel {
  const user = stackUser(payload);
  if (user?.reputation === undefined) {
    return { empty: true, title: NO_REPUTATION };
  }
  return { empty: false, title: "", value: user.reputation };
}
