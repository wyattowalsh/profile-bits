import { describe, expect, it } from "vitest";
import { osfNodes, osfUser, parseOsfNodes, parseOsfUser } from "./payload.js";

describe("osf payload", () => {
  it("omits a missing name and keeps an empty node list", () => {
    expect(
      parseOsfUser({ data: { id: "abcde", attributes: { full_name: "  " } } }),
    ).toEqual({ id: "abcde" });
    expect(parseOsfNodes({ data: [] })).toEqual([]);
    expect(parseOsfUser({ data: { attributes: {} } })).toBeNull();
  });

  it("does not invent a node count when the dump omits nodes", () => {
    const payload = { user: { id: "abcde", fullName: "Ada" } };
    expect(osfUser(payload)?.fullName).toBe("Ada");
    expect(osfNodes(payload)).toBeUndefined();
    expect(osfNodes({ user: { id: "abcde" }, nodes: [] })).toEqual([]);
  });
});
