import { anilistActivity } from "../../../../../integrations/src/anilist/payload.ts";

export const EMPTY_TITLE = "No activity data";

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

export type ActivityDay = { n: number; count?: number };

export type CalendarViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      label: string;
      monthLabel: string;
      days: readonly ActivityDay[];
    };

export function calendarViewModel(payload: unknown): CalendarViewModel {
  const rows = anilistActivity(payload);
  if (rows.length === 0) {
    return { empty: true, title: EMPTY_TITLE };
  }
  let latest = rows[0];
  if (latest === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  for (const row of rows) {
    if (row.at >= latest.at) {
      latest = row;
    }
  }
  const date = new Date(latest.at * 1000);
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  const month = MONTHS[monthIndex];
  if (month === undefined) {
    return { empty: true, title: EMPTY_TITLE };
  }
  const last = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const counts = new Map<number, number>();
  for (const row of rows) {
    const stamp = new Date(row.at * 1000);
    if (stamp.getUTCFullYear() !== year || stamp.getUTCMonth() !== monthIndex) {
      continue;
    }
    const day = stamp.getUTCDate();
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
  return {
    empty: false,
    title: "",
    label: latest.label,
    monthLabel: `${month} ${String(year)}`,
    days,
  };
}
