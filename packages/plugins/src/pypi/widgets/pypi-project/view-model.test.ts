import { describe, expect, it, vi } from "vitest";
import { NO_PROJECT, projectViewModel } from "./view-model.js";

describe("projectViewModel", () => {
  it("reads project stats without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      projectViewModel({
        project: {
          info: {
            name: "requests",
            version: "2.32.3",
            summary: "Python HTTP for Humans.",
            requires_python: ">=3.8",
            yanked: false,
          },
        },
        user: "ignored",
        unexpected: true,
      }),
    ).toEqual({
      empty: false,
      title: "requests",
      description: "Python HTTP for Humans.",
      stats: [
        { label: "Version", value: "2.32.3" },
        { label: "Python", value: ">=3.8" },
        { label: "Yanked", value: "false" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps yanked false and does not invent a summary", () => {
    expect(
      projectViewModel({
        project: { info: { name: "requests", yanked: false } },
      }),
    ).toEqual({
      empty: false,
      title: "requests",
      stats: [{ label: "Yanked", value: "false" }],
    });
  });

  it("renders empty copy when the project name is omitted", () => {
    expect(projectViewModel({ user: "requests", extra: 1 })).toEqual({
      empty: true,
      title: NO_PROJECT,
    });
  });
});
