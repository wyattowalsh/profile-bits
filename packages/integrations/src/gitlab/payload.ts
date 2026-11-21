/**
 * GitLab users, projects, and events. Widgets select projects and events.
 * No HTTP. Missing counts stay omitted. Explicit 0 is kept.
 */
import * as z from "zod";

export type GitlabUser = {
  id: number;
  username: string;
};

export type GitlabProject = {
  name: string;
  starCount?: number;
};

export type GitlabEvent = {
  createdAt: string;
  action?: string;
  count?: number;
};

export type GitlabDump = {
  user: GitlabUser;
  projects: readonly GitlabProject[];
  events: readonly GitlabEvent[];
};

const UserItemSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
});

const ProjectItemSchema = z.object({
  name: z.string(),
  star_count: z.number().finite().nullish(),
});

const EventItemSchema = z.object({
  created_at: z.string(),
  action_name: z.string().nullish(),
  count: z.number().finite().nullish(),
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

function readUser(raw: unknown): GitlabUser | null {
  const parsed = UserItemSchema.safeParse(raw);
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id)) {
    return null;
  }
  const username = parsed.data.username.trim();
  if (username.length < 1) {
    return null;
  }
  return { id: parsed.data.id, username };
}

function readProject(raw: unknown): GitlabProject | null {
  const parsed = ProjectItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const name = parsed.data.name.trim();
  if (name.length < 1) {
    return null;
  }
  const project: GitlabProject = { name };
  if (parsed.data.star_count != null) {
    project.starCount = parsed.data.star_count;
  }
  return project;
}

function readEvent(raw: unknown): GitlabEvent | null {
  const parsed = EventItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const createdAt = parsed.data.created_at.trim();
  if (createdAt.length < 1 || Number.isNaN(Date.parse(createdAt))) {
    return null;
  }
  const event: GitlabEvent = { createdAt };
  const action = cleanText(parsed.data.action_name);
  if (action !== undefined) {
    event.action = action;
  }
  if (parsed.data.count != null) {
    event.count = parsed.data.count;
  }
  return event;
}

/** Users search. Null is an empty identity. */
export function parseGitlabUsers(raw: unknown): GitlabUser | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  for (const item of raw) {
    const user = readUser(item);
    if (user != null) {
      return user;
    }
  }
  return null;
}

/** Project list. Null is a failed payload. An empty array is no projects. */
export function parseGitlabProjects(raw: unknown): GitlabProject[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const projects: GitlabProject[] = [];
  for (const item of raw) {
    const project = readProject(item);
    if (project != null) {
      projects.push(project);
    }
  }
  return projects;
}

/** Event list. Null is a failed payload. An empty array is no activity. */
export function parseGitlabEvents(raw: unknown): GitlabEvent[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const events: GitlabEvent[] = [];
  for (const item of raw) {
    const event = readEvent(item);
    if (event != null) {
      events.push(event);
    }
  }
  return events;
}

const DumpProjectSchema = z.object({
  name: z.string(),
  starCount: z.number().finite().nullish(),
});

const DumpEventSchema = z.object({
  createdAt: z.string(),
  action: z.string().nullish(),
  count: z.number().finite().nullish(),
});

export function gitlabProjects(payload: unknown): GitlabProject[] {
  const projects = asRecord(payload)?.projects;
  if (!Array.isArray(projects)) {
    return [];
  }
  const rows: GitlabProject[] = [];
  for (const item of projects) {
    const parsed = DumpProjectSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const name = parsed.data.name.trim();
    if (name.length < 1) {
      continue;
    }
    const project: GitlabProject = { name };
    if (parsed.data.starCount != null) {
      project.starCount = parsed.data.starCount;
    }
    rows.push(project);
  }
  return rows;
}

export function gitlabEvents(payload: unknown): GitlabEvent[] {
  const events = asRecord(payload)?.events;
  if (!Array.isArray(events)) {
    return [];
  }
  const rows: GitlabEvent[] = [];
  for (const item of events) {
    const parsed = DumpEventSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const createdAt = parsed.data.createdAt.trim();
    if (createdAt.length < 1) {
      continue;
    }
    const event: GitlabEvent = { createdAt };
    const action = cleanText(parsed.data.action);
    if (action !== undefined) {
      event.action = action;
    }
    if (parsed.data.count != null) {
      event.count = parsed.data.count;
    }
    rows.push(event);
  }
  return rows;
}
