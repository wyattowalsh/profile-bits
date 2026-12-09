import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, repoViewModel } from "./view-model.js";

describe("dockerhub repo view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("shows the name without inventing stars, and keeps zero stars", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(repoViewModel({ name: "library/nginx" })).toEqual({
      empty: false,
      title: "",
      name: "library/nginx",
    });
    expect(repoViewModel({ name: "library/nginx", starCount: 0 })).toEqual({
      empty: false,
      title: "",
      name: "library/nginx",
      stars: 0,
    });
    expect(repoViewModel({ pullCount: 1 })).toEqual({
      empty: true,
      title: "No repo data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
