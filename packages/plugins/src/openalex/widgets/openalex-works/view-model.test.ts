import { describe, expect, it, vi } from "vitest";
import { NO_WORKS, worksViewModel } from "./view-model.js";

describe("worksViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(worksViewModel({ author: { worksCount: 0 } })).toEqual({
      empty: false,
      title: "",
      headers: ["Works"],
      rows: [["0"]],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(worksViewModel({}).empty).toBe(true);
    expect(worksViewModel({}).title).toBe(NO_WORKS);
  });
});
