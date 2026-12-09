/**
 * YouTube channel and search payloads.
 * No HTTP. subscriberCount is read only when present. A missing string is not 0.
 */
import * as z from "zod";

export type YoutubeChannel = {
  title?: string;
  thumbnailUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
};

export type YoutubeDump = {
  channel: YoutubeChannel;
  uploadValues: readonly number[];
};

const ThumbnailSchema = z.object({
  url: z.string(),
});

const ChannelItemSchema = z.object({
  snippet: z
    .object({
      title: z.string().nullish(),
      thumbnails: z
        .object({
          default: ThumbnailSchema.nullish(),
          medium: ThumbnailSchema.nullish(),
          high: ThumbnailSchema.nullish(),
        })
        .nullish(),
    })
    .nullish(),
  statistics: z
    .object({
      subscriberCount: z.union([z.number(), z.string()]).nullish(),
      videoCount: z.union([z.number(), z.string()]).nullish(),
    })
    .nullish(),
});

const SearchItemSchema = z.object({
  snippet: z
    .object({
      publishedAt: z.string().nullish(),
    })
    .nullish(),
});

const ItemsSchema = z.object({
  items: z.array(z.unknown()).optional(),
  error: z.unknown().optional(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

/** Integer field. Absent, blank, and non-numeric strings are omitted, not coerced to 0. */
export function readYoutubeCount(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return undefined;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readThumbnail(
  item: z.infer<typeof ChannelItemSchema>,
): string | undefined {
  const thumbnails = item.snippet?.thumbnails;
  const candidates = [
    thumbnails?.default?.url,
    thumbnails?.medium?.url,
    thumbnails?.high?.url,
  ];
  for (const candidate of candidates) {
    const url = cleanText(candidate);
    if (url !== undefined && url.startsWith("https://")) {
      return url;
    }
  }
  return undefined;
}

function readChannel(raw: unknown): YoutubeChannel | null {
  const parsed = ChannelItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const channel: YoutubeChannel = {};
  const title = cleanText(parsed.data.snippet?.title);
  if (title !== undefined) {
    channel.title = title;
  }
  const thumbnailUrl = readThumbnail(parsed.data);
  if (thumbnailUrl !== undefined) {
    channel.thumbnailUrl = thumbnailUrl;
  }
  const subscriberCount = readYoutubeCount(
    parsed.data.statistics?.subscriberCount,
  );
  if (subscriberCount !== undefined) {
    channel.subscriberCount = subscriberCount;
  }
  const videoCount = readYoutubeCount(parsed.data.statistics?.videoCount);
  if (videoCount !== undefined) {
    channel.videoCount = videoCount;
  }
  if (
    channel.title === undefined &&
    channel.thumbnailUrl === undefined &&
    channel.subscriberCount === undefined &&
    channel.videoCount === undefined
  ) {
    return null;
  }
  return channel;
}

/** channels.list. Null is an error or an empty items list. */
export function parseYoutubeChannel(raw: unknown): YoutubeChannel | null {
  const envelope = ItemsSchema.safeParse(raw);
  if (!envelope.success || envelope.data.error != null) {
    return null;
  }
  for (const item of envelope.data.items ?? []) {
    const channel = readChannel(item);
    if (channel != null) {
      return channel;
    }
  }
  return null;
}

/**
 * search.list values for the uploads sparkline.
 * Present search items become one point each.
 * When there are no items, a present videoCount (including 0) is the series.
 * A missing videoCount with no items is an empty series, not [0].
 */
export function parseYoutubeUploads(
  raw: unknown,
  videoCount?: number,
): number[] | null {
  const envelope = ItemsSchema.safeParse(raw);
  if (!envelope.success || envelope.data.error != null) {
    return null;
  }
  const items = envelope.data.items ?? [];
  let present = 0;
  for (const item of items) {
    if (SearchItemSchema.safeParse(item).success) {
      present += 1;
    }
  }
  if (present > 0) {
    return Array.from({ length: present }, () => 1);
  }
  if (videoCount !== undefined) {
    return [videoCount];
  }
  return [];
}

const DumpChannelSchema = z.object({
  title: z.string().nullish(),
  thumbnailUrl: z.string().nullish(),
  subscriberCount: z.number().finite().nullish(),
  videoCount: z.number().finite().nullish(),
});

export function youtubeChannel(payload: unknown): YoutubeChannel | null {
  const parsed = DumpChannelSchema.safeParse(asRecord(payload)?.channel);
  if (!parsed.success) {
    return null;
  }
  const channel: YoutubeChannel = {};
  const title = cleanText(parsed.data.title);
  if (title !== undefined) {
    channel.title = title;
  }
  const thumbnailUrl = cleanText(parsed.data.thumbnailUrl);
  if (thumbnailUrl !== undefined) {
    channel.thumbnailUrl = thumbnailUrl;
  }
  if (parsed.data.subscriberCount != null) {
    channel.subscriberCount = parsed.data.subscriberCount;
  }
  if (parsed.data.videoCount != null) {
    channel.videoCount = parsed.data.videoCount;
  }
  if (
    channel.title === undefined &&
    channel.thumbnailUrl === undefined &&
    channel.subscriberCount === undefined &&
    channel.videoCount === undefined
  ) {
    return null;
  }
  return channel;
}

export function youtubeUploads(payload: unknown): number[] | undefined {
  const values = asRecord(payload)?.uploadValues;
  if (!Array.isArray(values)) {
    return undefined;
  }
  const numbers: number[] = [];
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      numbers.push(value);
    }
  }
  return numbers;
}
