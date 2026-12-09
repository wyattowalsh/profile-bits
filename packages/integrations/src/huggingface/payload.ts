/**
 * Hugging Face model list. Widgets read the normalized dump. No HTTP.
 */
import * as z from "zod";

export type HfModel = {
  title: string;
  meta?: string;
  likes?: number;
};

export type HuggingfaceDump = {
  author: string;
  models: readonly HfModel[];
};

const ModelSchema = z.object({
  id: z.string(),
  likes: z.number().finite().nullish(),
  pipeline_tag: z.string().nullish(),
});

function clean(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function count(value: number | null | undefined): number | undefined {
  if (value == null || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readModel(raw: unknown): HfModel | null {
  const parsed = ModelSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const title = clean(parsed.data.id);
  if (title === undefined) {
    return null;
  }
  const model: HfModel = { title };
  const pipeline = clean(parsed.data.pipeline_tag);
  const likes = count(parsed.data.likes);
  const parts: string[] = [];
  if (pipeline !== undefined) {
    parts.push(pipeline);
  }
  if (likes !== undefined) {
    parts.push(`${String(likes)} likes`);
    model.likes = likes;
  }
  if (parts.length > 0) {
    model.meta = parts.join(" · ");
  }
  return model;
}

/** Model array plus the requested author. Null is a failed body. */
export function parseHuggingfaceModels(
  raw: unknown,
  author: string,
): HuggingfaceDump | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const models: HfModel[] = [];
  for (const item of raw) {
    const model = readModel(item);
    if (model != null) {
      models.push(model);
    }
  }
  return { author, models };
}

/** Sum of present numeric likes. A missing likes field is not zero. */
export function hfLikes(payload: unknown): number | undefined {
  const models = asRecord(payload)?.models;
  if (!Array.isArray(models)) {
    return undefined;
  }
  let sum = 0;
  let seen = false;
  for (const item of models) {
    const likes = asRecord(item)?.likes;
    if (typeof likes !== "number") {
      continue;
    }
    const value = count(likes);
    if (value === undefined) {
      continue;
    }
    seen = true;
    sum += value;
  }
  return seen ? sum : undefined;
}

export function hfModels(payload: unknown): HfModel[] {
  const models = asRecord(payload)?.models;
  if (!Array.isArray(models)) {
    return [];
  }
  const rows: HfModel[] = [];
  for (const item of models) {
    const record = asRecord(item);
    const title = clean(
      typeof record?.title === "string" ? record.title : undefined,
    );
    if (title === undefined) {
      continue;
    }
    const row: HfModel = { title };
    const meta = clean(
      typeof record?.meta === "string" ? record.meta : undefined,
    );
    if (meta !== undefined) {
      row.meta = meta;
    }
    if (typeof record?.likes === "number") {
      const likes = count(record.likes);
      if (likes !== undefined) {
        row.likes = likes;
      }
    }
    rows.push(row);
  }
  return rows;
}
