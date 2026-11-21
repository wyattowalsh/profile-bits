import { codewarsHonor } from "../select-dump.js";

export const NO_HONOR = "No honor data";

export type HonorViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; honor: number; ring?: number };

export function honorViewModel(payload: unknown): HonorViewModel {
  const honor = codewarsHonor(payload);
  if (honor == null) {
    return { empty: true, title: NO_HONOR };
  }
  if (honor.ring === undefined) {
    return { empty: false, title: "", honor: honor.honor };
  }
  return { empty: false, title: "", honor: honor.honor, ring: honor.ring };
}
