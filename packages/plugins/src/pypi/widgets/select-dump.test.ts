import { describe, expect, it, vi } from "vitest";
import { pypiDownloads, pypiProject } from "./select-dump.js";

const DUMP = {
  package: "requests",
  recent: {
    data: { last_day: 10, last_week: 0, last_month: 80 },
    package: "requests",
    type: "recent_downloads",
  },
  project: {
    info: {
      name: "requests",
      version: "2.32.3",
      summary: "Python HTTP for Humans.",
      license: "Apache-2.0",
      requires_python: ">=3.8",
      yanked: false,
    },
    unexpected: true,
  },
  user: "not-the-identity",
};

describe("pypi select-dump", () => {
  it("reads recent windows and project stats without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(pypiDownloads(DUMP)).toEqual({
      name: "requests",
      periods: [
        { label: "Last day", value: 10 },
        { label: "Last week", value: 0 },
        { label: "Last month", value: 80 },
      ],
    });
    expect(pypiProject(DUMP)).toEqual({
      name: "requests",
      description: "Python HTTP for Humans.",
      stats: [
        { label: "Version", value: "2.32.3" },
        { label: "Python", value: ">=3.8" },
        { label: "License", value: "Apache-2.0" },
        { label: "Yanked", value: "false" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps a zero download count and does not invent an omitted window", () => {
    expect(
      pypiDownloads({
        package: "requests",
        recent: { data: { last_day: 0, last_month: 4 } },
        project: { info: { name: "requests" } },
      }),
    ).toEqual({
      name: "requests",
      periods: [
        { label: "Last day", value: 0 },
        { label: "Last month", value: 4 },
      ],
    });
    expect(
      pypiProject({
        project: { info: { name: "requests", version: "1.0.0" } },
        recent: { data: { last_month: null } },
        extra: true,
      }),
    ).toEqual({
      name: "requests",
      stats: [{ label: "Version", value: "1.0.0" }],
    });
  });

  it("does not treat user as the project name", () => {
    expect(
      pypiDownloads({ user: "requests", recent: { data: { last_day: 1 } } }),
    ).toBeNull();
    expect(
      pypiProject({ user: "requests", info: { name: "requests" } }),
    ).toBeNull();
  });

  it("returns null when the series or the project name is missing", () => {
    expect(
      pypiDownloads({
        project: { info: { name: "requests", version: "1" } },
        recent: { package: "requests" },
      }),
    ).toBeNull();
    expect(
      pypiDownloads({
        project: { info: { name: "" } },
        recent: { data: { last_day: 1 }, package: "" },
      }),
    ).toBeNull();
    expect(pypiProject({ project: { info: { version: "1" } } })).toBeNull();
    expect(pypiProject({ project: { info: { name: "requests" } } })).toEqual({
      name: "requests",
      stats: [{ label: "Project", value: "requests" }],
    });
  });
});
