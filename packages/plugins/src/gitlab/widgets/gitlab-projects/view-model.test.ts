import { describe, expect, it, vi } from "vitest";
import { NO_PROJECTS, projectsViewModel } from "./view-model.js";

describe("projectsViewModel", () => {
  it("lists projects and keeps a zero star count without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      projectsViewModel({
        projects: [
          { id: 1, name: "API", starCount: 0 },
          { id: 2, name: "Docs", starCount: 4 },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "API", meta: "0" },
        { title: "Docs", meta: "4" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a star count when the project omits it", () => {
    expect(
      projectsViewModel({ projects: [{ id: 1, name: "Bare" }] }),
    ).toEqual({
      empty: false,
      title: "",
      items: [{ title: "Bare" }],
    });
    expect(projectsViewModel({ projects: [] })).toEqual({
      empty: true,
      title: NO_PROJECTS,
    });
    expect(projectsViewModel({})).toEqual({ empty: true, title: NO_PROJECTS });
  });
});
