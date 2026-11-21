import { describe, expect, it, vi } from "vitest";
import { launchpadUserViewModel, NO_USER } from "./view-model.js";

describe("launchpadUserViewModel", () => {
  it("renders karma 0 when the dump has it", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      launchpadUserViewModel({
        person: { name: "sabdfl", displayName: "Mark", karma: 0 },
      }),
    ).toEqual({ empty: false, title: "", name: "Mark", karma: 0 });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent karma when the dump omits it", () => {
    expect(launchpadUserViewModel({ person: { name: "sabdfl" } })).toEqual({
      empty: false,
      title: "",
      name: "sabdfl",
    });
    expect(launchpadUserViewModel({})).toEqual({ empty: true, title: NO_USER });
  });
});
