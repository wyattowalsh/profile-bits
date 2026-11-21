import { monkeytypePbs } from "../../../../../integrations/src/monkeytype/payload.ts";

export const NO_PBS = "No personal bests";

export type PbsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function pbsViewModel(payload: unknown): PbsViewModel {
  const ordered = [...monkeytypePbs(payload)].sort((left, right) => {
    const leftTime = left.timestamp ?? Number.POSITIVE_INFINITY;
    const rightTime = right.timestamp ?? Number.POSITIVE_INFINITY;
    return leftTime - rightTime;
  });
  if (ordered.length < 1) {
    return { empty: true, title: NO_PBS };
  }
  return {
    empty: false,
    title: "",
    values: ordered.map((pb) => pb.wpm),
  };
}
