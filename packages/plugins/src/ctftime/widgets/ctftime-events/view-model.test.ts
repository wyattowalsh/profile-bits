import { describe, expect, it, vi } from "vitest";
import { eventsViewModel, NO_EVENTS } from "./view-model.js";

describe("eventsViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(eventsViewModel({ events: [{ label: "Finals" }] }).empty).toBe(
      false,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(eventsViewModel({}).empty).toBe(true);
    expect(eventsViewModel({}).title).toBe(NO_EVENTS);
  });
});
