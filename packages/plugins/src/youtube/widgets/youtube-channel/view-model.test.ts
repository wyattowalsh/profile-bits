import { describe, expect, it, vi } from "vitest";
import { channelViewModel, NO_CHANNEL } from "./view-model.js";

describe("channelViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      channelViewModel({
        channel: { thumbnailUrl: "https://i.ytimg.com/a.jpg", title: "Bits" },
      }).empty,
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(channelViewModel({}).empty).toBe(true);
    expect(channelViewModel({}).title).toBe(NO_CHANNEL);
  });
});
