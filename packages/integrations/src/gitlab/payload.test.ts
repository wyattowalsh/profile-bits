import { describe, expect, it } from "vitest";
import {
  gitlabEvents,
  gitlabProjects,
  parseGitlabEvents,
  parseGitlabProjects,
  parseGitlabUsers,
} from "./payload.js";

describe("gitlab payload", () => {
  it("parses a user, project names, and keeps an explicit zero star count", () => {
    expect(
      parseGitlabUsers([
        { id: 1, username: " gitlab-org ", name: "GitLab", extra: true },
      ]),
    ).toEqual({ id: 1, username: "gitlab-org" });
    expect(
      parseGitlabProjects([
        { id: 9, name: " GitLab ", star_count: 0, forks_count: 3 },
        { id: 10, name: "   " },
        { id: 11, name: "Uncounted" },
      ]),
    ).toEqual([
      { name: "GitLab", starCount: 0 },
      { name: "Uncounted" },
    ]);
    expect(parseGitlabProjects([{ name: "Uncounted" }])?.[0]?.starCount).toBe(
      undefined,
    );
  });

  it("treats an empty user list as an empty identity and omits undated events", () => {
    expect(parseGitlabUsers([])).toBeNull();
    expect(parseGitlabUsers({})).toBeNull();
    expect(
      parseGitlabEvents([
        {
          created_at: "2026-03-15T12:00:00.000Z",
          action_name: "pushed",
          count: 0,
        },
        { action_name: "created", created_at: "not-a-date" },
        { created_at: "2026-03-16T12:00:00.000Z" },
      ]),
    ).toEqual([
      {
        createdAt: "2026-03-15T12:00:00.000Z",
        action: "pushed",
        count: 0,
      },
      { createdAt: "2026-03-16T12:00:00.000Z" },
    ]);
    expect(parseGitlabEvents([])).toEqual([]);
    expect(parseGitlabEvents({})).toBeNull();
  });

  it("selects a dump without inventing a star count", () => {
    const dump = {
      user: { id: 1, username: "gitlab-org" },
      projects: [
        { name: "GitLab", starCount: 0, extra: true },
        { name: "Bare" },
      ],
      events: [{ createdAt: "2026-03-15T12:00:00.000Z", count: 0 }],
    };
    expect(gitlabProjects(dump)).toEqual([
      { name: "GitLab", starCount: 0 },
      { name: "Bare" },
    ]);
    expect(gitlabProjects(dump)[1]?.starCount).toBeUndefined();
    expect(gitlabEvents(dump)[0]?.count).toBe(0);
    expect(gitlabProjects({ events: [] })).toEqual([]);
  });
});
