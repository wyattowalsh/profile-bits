import { describe, expect, it } from "vitest";
import {
  modrinthStat,
  modrinthVersions,
  parseModrinthDump,
} from "./payload.js";

describe("modrinth payload", () => {
  it("reads project stats and version objects, including a zero download", () => {
    const dump = parseModrinthDump(
      {
        id: "AABB",
        slug: "sodium",
        title: "Sodium",
        description: " Renderer ",
        downloads: 9,
        followers: 4,
        project_type: "mod",
        versions: [
          { version_number: "0.5.0", downloads: 3, name: "Sodium 0.5" },
          { version_number: "0.4.0", downloads: 0 },
        ],
        game_versions: ["1.21"],
        extra: true,
      },
      "sodium",
    );
    expect(dump?.title).toBe("Sodium");
    expect(dump?.downloads).toBe(9);
    expect(dump?.versions).toEqual([
      { title: "0.5.0", meta: "3" },
      { title: "0.4.0", meta: "0" },
    ]);
    expect(modrinthStat(dump)?.stats).toEqual([
      { label: "Downloads", value: 9 },
      { label: "Followers", value: 4 },
      { label: "Type", value: "mod" },
    ]);
    expect(modrinthVersions(dump)?.items[0]).toEqual({
      title: "0.5.0",
      meta: "3",
    });
  });

  it("lists version ids and does not invent downloads when they are omitted", () => {
    const dump = parseModrinthDump(
      { id: "AABB", slug: "sodium", title: "Sodium", versions: ["abc", "def"] },
      "AABB",
    );
    expect(dump?.downloads).toBeUndefined();
    expect(dump?.versions).toEqual([{ title: "abc" }, { title: "def" }]);
    expect(modrinthVersions(dump)?.items).toEqual([
      { title: "abc" },
      { title: "def" },
    ]);
    expect(modrinthStat({ title: "Sodium" })?.stats).toEqual([
      { label: "Project", value: "Sodium" },
    ]);
    expect(modrinthVersions({ title: "Sodium", versions: [] })).toBeNull();
  });

  it("rejects a project whose slug and id do not match", () => {
    expect(
      parseModrinthDump({ id: "ZZ", slug: "other", title: "Other" }, "sodium"),
    ).toBeNull();
  });
});
