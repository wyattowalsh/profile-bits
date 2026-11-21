import { describe, expect, it } from "vitest";
import { parsePypiDump } from "./payload.js";

const RECENT = {
  data: { last_day: 10, last_week: 0, last_month: 80 },
  package: "requests",
  type: "recent_downloads",
};

const PROJECT = {
  info: { name: "requests", version: "2.32.3", summary: "HTTP" },
  unexpected: true,
};

describe("parsePypiDump", () => {
  it("keeps extra keys on both documents", () => {
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: RECENT,
        project: PROJECT,
      }),
    ).toEqual({
      package: "requests",
      recent: RECENT,
      project: PROJECT,
    });
  });

  it("returns null without a data object, a project name, or an identity", () => {
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: { package: "requests" },
        project: PROJECT,
      }),
    ).toBeNull();
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: RECENT,
        project: { info: { version: "1" } },
      }),
    ).toBeNull();
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: RECENT,
        project: { info: { name: "" } },
      }),
    ).toBeNull();
    expect(
      parsePypiDump({
        packageName: "   ",
        recent: RECENT,
        project: PROJECT,
      }),
    ).toBeNull();
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: [],
        project: PROJECT,
      }),
    ).toBeNull();
    expect(
      parsePypiDump({
        packageName: "requests",
        recent: RECENT,
        project: [],
      }),
    ).toBeNull();
  });
});
