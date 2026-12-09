import { describe, expect, it, vi } from "vitest";
import { answersViewModel, NO_ANSWERS } from "./view-model.js";

describe("answersViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      answersViewModel({ answers: [{ title: "How", score: 0 }] }).empty,
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(answersViewModel({}).empty).toBe(true);
    expect(answersViewModel({}).title).toBe(NO_ANSWERS);
  });
});
