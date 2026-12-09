import { describe, expect, it } from "vitest";
import { hfModels, parseHuggingfaceModels } from "./payload.js";

describe("huggingface payload", () => {
  it("keeps zero likes and omits a missing like count", () => {
    expect(
      parseHuggingfaceModels(
        [
          { id: "org/model", likes: 0, pipeline_tag: "text" },
          { id: "org/other", likes: null },
          { likes: 4 },
        ],
        "org",
      ),
    ).toEqual({
      author: "org",
      models: [
        { title: "org/model", likes: 0, meta: "text · 0 likes" },
        { title: "org/other" },
      ],
    });
    expect(
      hfModels({ models: [{ title: "org/other" }] })[0]?.likes,
    ).toBeUndefined();
  });

  it("treats a non-array body as a failure and an empty array as no models", () => {
    expect(parseHuggingfaceModels({ error: "nope" }, "org")).toBeNull();
    expect(parseHuggingfaceModels([], "org")).toEqual({
      author: "org",
      models: [],
    });
  });
});
