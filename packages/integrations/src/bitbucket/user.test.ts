import { describe, expect, it } from "vitest";
import { normalizeBitbucketUser } from "./user.js";

describe("bitbucket user", () => {
  it("trims a valid identity", () => {
    expect(normalizeBitbucketUser(" atlassian ")).toBe(
      "atlassian",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeBitbucketUser("")).toBeUndefined();
    expect(normalizeBitbucketUser("   ")).toBeUndefined();
    expect(normalizeBitbucketUser("bad/name")).toBeUndefined();
    expect(normalizeBitbucketUser("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeBitbucketUser("../admin")).toBeUndefined();
    expect(normalizeBitbucketUser("has space")).toBeUndefined();
  });
});
