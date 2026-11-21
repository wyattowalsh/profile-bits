import * as z from "zod";

export type HackernewsStory = {
  id: number;
  title: string;
  by?: string;
  url?: string;
  score?: number;
};

export type HackernewsUserRecord = {
  id: string;
  karma?: number;
  submitted: readonly number[];
};

export type HackernewsDump = {
  user: {
    id: string;
    karma?: number;
  };
  stories: HackernewsStory[];
};

const HackernewsUserResponseSchema = z.object({
  id: z.string().min(1),
  karma: z.number().finite().optional(),
  submitted: z.array(z.number().int()).optional(),
});

const HackernewsItemResponseSchema = z.object({
  id: z.number().int(),
  type: z.string().optional(),
  title: z.string().optional(),
  url: z.string().optional(),
  by: z.string().optional(),
  score: z.number().finite().optional(),
  dead: z.boolean().optional(),
  deleted: z.boolean().optional(),
});

export function parseHackernewsUser(raw: unknown): HackernewsUserRecord | null {
  if (raw == null) {
    return null;
  }
  const parsed = HackernewsUserResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const submitted = (parsed.data.submitted ?? []).filter(
    (id) => Number.isSafeInteger(id) && id > 0,
  );
  if (parsed.data.karma === undefined) {
    return { id: parsed.data.id, submitted };
  }
  return { id: parsed.data.id, karma: parsed.data.karma, submitted };
}

export function parseHackernewsStory(raw: unknown): HackernewsStory | null {
  if (raw == null) {
    return null;
  }
  const parsed = HackernewsItemResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const item = parsed.data;
  const title = item.title?.trim() ?? "";
  if (
    item.dead === true ||
    item.deleted === true ||
    item.type !== "story" ||
    title === ""
  ) {
    return null;
  }
  const story: HackernewsStory = { id: item.id, title };
  if (item.by !== undefined && item.by !== "") {
    story.by = item.by;
  }
  if (item.url !== undefined && item.url !== "") {
    story.url = item.url;
  }
  if (item.score !== undefined) {
    story.score = item.score;
  }
  return story;
}
