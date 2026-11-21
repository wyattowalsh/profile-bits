import { describe, expect, it } from "vitest";
import { dockerPulls, dockerRepo, parseDockerhubRepo } from "./payload.js";

describe("dockerhub payload", () => {
  it("keeps zero pulls and omits a missing star count", () => {
    expect(
      parseDockerhubRepo({
        namespace: "library",
        name: "nginx",
        pull_count: 0,
        star_count: null,
        description: "ignored",
      }),
    ).toEqual({ name: "library/nginx", pullCount: 0 });
    expect(dockerPulls({ name: "library/nginx", pullCount: 0 })).toBe(0);
    expect(dockerPulls({ name: "library/nginx" })).toBeUndefined();
    expect(dockerRepo({ name: "library/nginx", starCount: 0 })).toEqual({
      name: "library/nginx",
      stars: 0,
    });
    expect(dockerRepo({ pullCount: 4 })).toBeNull();
  });

  it("treats a nameless body as an empty identity", () => {
    expect(parseDockerhubRepo({ pull_count: 1 })).toBeNull();
  });
});
