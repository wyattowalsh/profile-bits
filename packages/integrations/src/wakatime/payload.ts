import type { CodingIncludeToken } from "@profile-bits/core";
import * as z from "zod";

export const WakatimeSliceItemSchema = z.object({
  name: z.string(),
  total_seconds: z.number(),
  percent: z.number().optional(),
  text: z.string().optional(),
  digital: z.string().optional(),
  hours: z.number().optional(),
  minutes: z.number().optional(),
  seconds: z.number().optional(),
  machine_name_id: z.string().optional(),
});
export type WakatimeSliceItem = z.infer<typeof WakatimeSliceItemSchema>;

export const WakatimeBestDaySchema = z.object({
  date: z.string().optional(),
  text: z.string().optional(),
  total_seconds: z.number().optional(),
});
export type WakatimeBestDay = z.infer<typeof WakatimeBestDaySchema>;

const WakatimeSliceListSchema = z.array(WakatimeSliceItemSchema).optional();

export const WakatimeStatsDataSchema = z.object({
  total_seconds: z.number(),
  human_readable_total: z.string(),
  total_seconds_including_other_language: z.number().optional(),
  human_readable_total_including_other_language: z.string().optional(),
  daily_average: z.number().optional(),
  daily_average_including_other_language: z.number().optional(),
  human_readable_daily_average: z.string().optional(),
  human_readable_daily_average_including_other_language: z.string().optional(),
  is_up_to_date: z.boolean().optional(),
  best_day: WakatimeBestDaySchema.optional(),
  categories: WakatimeSliceListSchema,
  machines: WakatimeSliceListSchema,
  dependencies: WakatimeSliceListSchema,
  languages: WakatimeSliceListSchema,
  editors: WakatimeSliceListSchema,
  projects: WakatimeSliceListSchema,
  operating_systems: WakatimeSliceListSchema,
  range: z.string().optional(),
  human_readable_range: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  timezone: z.string().optional(),
});
export type WakatimeStatsData = z.infer<typeof WakatimeStatsDataSchema>;

export const WakatimeStatsEnvelopeSchema = z.object({
  data: WakatimeStatsDataSchema,
});
export type WakatimeStatsEnvelope = z.infer<typeof WakatimeStatsEnvelopeSchema>;

const CODING_WINDOW_KEYS = [
  "human_readable_range",
  "start",
  "end",
  "timezone",
] as const;

export type CodingPayload = Pick<
  WakatimeStatsData,
  (typeof CODING_WINDOW_KEYS)[number]
> & {
  total_seconds: number;
  human_readable_total: string;
  languages?: WakatimeSliceItem[];
  editors?: WakatimeSliceItem[];
  projects?: WakatimeSliceItem[];
  os?: WakatimeSliceItem[];
};

const INCLUDE_SOURCE: Record<
  CodingIncludeToken,
  keyof Pick<
    WakatimeStatsData,
    "languages" | "editors" | "projects" | "operating_systems"
  >
> = {
  languages: "languages",
  editors: "editors",
  projects: "projects",
  os: "operating_systems",
};

function capSorted(
  items: readonly WakatimeSliceItem[],
  limit: number,
): WakatimeSliceItem[] {
  return [...items]
    .sort((a, b) => b.total_seconds - a.total_seconds)
    .slice(0, limit);
}

export function selectCodingPayload(
  data: WakatimeStatsData,
  include: readonly CodingIncludeToken[],
  limit: number,
): CodingPayload {
  const payload: CodingPayload = {
    total_seconds: data.total_seconds,
    human_readable_total: data.human_readable_total,
  };
  for (const key of CODING_WINDOW_KEYS) {
    const value = data[key];
    if (value !== undefined) {
      payload[key] = value;
    }
  }
  for (const key of include) {
    const source = data[INCLUDE_SOURCE[key]];
    if (source === undefined) {
      continue;
    }
    payload[key] = capSorted(source, limit);
  }
  return payload;
}
