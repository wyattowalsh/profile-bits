import { describe, expect, it, vi } from "vitest";
import { karmaViewModel, NO_KARMA } from "./view-model.js";

describe("karmaViewModel", () => {
  it("reads karma without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(karmaViewModel({ karma: 1234, unexpected: true })).toEqual({
      empty: false,
      title: "",
      karma: 1234,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders karma 0 and a negative value", () => {
    expect(karmaViewModel({ karma: 0 })).toEqual({
      empty: false,
      title: "",
      karma: 0,
    });
    expect(karmaViewModel({ karma: -4 })).toEqual({
      empty: false,
      title: "",
      karma: -4,
    });
  });

  it("renders empty copy when karma is omitted", () => {
    expect(
      karmaViewModel({ username: "jcs", is_admin: true, extra: 1 }),
    ).toEqual({ empty: true, title: NO_KARMA });
  });
});
