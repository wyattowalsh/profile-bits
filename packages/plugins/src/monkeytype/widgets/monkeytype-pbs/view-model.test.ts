import { describe, expect, it, vi } from "vitest";
import { NO_PBS, pbsViewModel } from "./view-model.js";

describe("monkeytype pbsViewModel", () => {
  it("orders wpm by timestamp and keeps zero without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      pbsViewModel({
        pbs: [
          { wpm: 90, timestamp: 2 },
          { wpm: 0, timestamp: 1 },
        ],
      }),
    ).toEqual({ empty: false, title: "", values: [0, 90] });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a series when personal bests are omitted", () => {
    expect(pbsViewModel({ profile: { name: "typer" } })).toEqual({
      empty: true,
      title: NO_PBS,
    });
    expect(pbsViewModel({ pbs: [] })).toEqual({ empty: true, title: NO_PBS });
  });
});
