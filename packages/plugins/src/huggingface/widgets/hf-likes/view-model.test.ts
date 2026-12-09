import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, ringViewModel } from "./view-model.js";

describe("huggingface ring view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("uses reported likes, including zero, and skips omitted likes", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      ringViewModel({
        models: [
          { title: "a", likes: 0 },
          { title: "b", likes: 0 },
        ],
      }),
    ).toEqual({ empty: false, title: "", value: 0 });
    expect(
      ringViewModel({
        models: [
          { title: "a", likes: 1 },
          { title: "b", likes: 3 },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      value: 75,
    });
    expect(ringViewModel({ models: [{ title: "a" }] })).toEqual({
      empty: true,
      title: "No likes data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
