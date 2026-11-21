import { gitlabEvents } from "../../../../../integrations/src/gitlab/payload.ts";

export const NO_ACTIVITY = "No activity";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type ActivityDay = {
  readonly n: number;
  readonly count?: number;
};

export type ActivityViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      monthLabel: string;
      days: readonly ActivityDay[];
    };

function monthCells(
  year: number,
  monthIndex: number,
  stamps: readonly number[],
): ActivityDay[] {
  const last = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const counts = new Map<number, number>();
  for (const stamp of stamps) {
    const date = new Date(stamp);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== monthIndex) {
      continue;
    }
    const day = date.getUTCDate();
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const days: ActivityDay[] = [];
  for (let n = 1; n <= last; n += 1) {
    const count = counts.get(n);
    if (count !== undefined && count > 0) {
      days.push({ n, count });
    } else {
      days.push({ n });
    }
  }
  return days;
}

export function activityViewModel(payload: unknown): ActivityViewModel {
  const stamps: number[] = [];
  for (const event of gitlabEvents(payload)) {
    const stamp = Date.parse(event.createdAt);
    if (!Number.isNaN(stamp)) {
      stamps.push(stamp);
    }
  }
  if (stamps.length < 1) {
    return { empty: true, title: NO_ACTIVITY };
  }
  const latest = Math.max(...stamps);
  const date = new Date(latest);
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  const label = MONTHS[monthIndex];
  if (label === undefined) {
    return { empty: true, title: NO_ACTIVITY };
  }
  return {
    empty: false,
    title: "",
    monthLabel: `${label} ${String(year)}`,
    days: monthCells(year, monthIndex, stamps),
  };
}
