import { speedrunPbs } from "../../../../../integrations/src/speedrun/payload.ts";

export const NO_PBS = "No personal bests";

export type PbsViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

function formatTime(seconds: number): string {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (hours > 0) {
    return `${String(hours)}:${pad(minutes)}:${pad(secs)}`;
  }
  return `${String(minutes)}:${pad(secs)}`;
}

export function pbsViewModel(payload: unknown): PbsViewModel {
  const pbs = speedrunPbs(payload);
  if (pbs.length < 1) {
    return { empty: true, title: NO_PBS };
  }
  return {
    empty: false,
    title: "",
    headers: ["Game", "Category", "Time", "Place"],
    rows: pbs
      .slice(0, 5)
      .map((pb) => [
        pb.game,
        pb.category ?? "",
        pb.timeSeconds === undefined ? "" : formatTime(pb.timeSeconds),
        pb.place === undefined ? "" : String(pb.place),
      ]),
  };
}
