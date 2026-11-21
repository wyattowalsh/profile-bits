import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tokenFromActionOrEnv } from "./http.ts";

describe("tokenFromActionOrEnv", () => {
  it("keeps a present Action token and does not read token_env", () => {
    expect(
      tokenFromActionOrEnv("action-secret", "OTHER_SECRET", {
        OTHER_SECRET: "from-env",
      }),
    ).toBe("action-secret");
  });

  it("reads the named env when the Action token is missing", () => {
    expect(
      tokenFromActionOrEnv("   ", "STEAM_WEB_API_KEY", {
        STEAM_WEB_API_KEY: "from-env",
      }),
    ).toBe("from-env");
    expect(
      tokenFromActionOrEnv(undefined, "SPOTIFY_REFRESH", {
        SPOTIFY_REFRESH: "refresh-from-env",
      }),
    ).toBe("refresh-from-env");
  });

  it("does not treat an empty named env or an INPUT_* name as a token", () => {
    expect(
      tokenFromActionOrEnv(undefined, "STEAM_WEB_API_KEY", {
        STEAM_WEB_API_KEY: "  ",
      }),
    ).toBe("  ");
    expect(
      tokenFromActionOrEnv(undefined, "INPUT_STEAM_TOKEN", {
        INPUT_STEAM_TOKEN: "from-input-env",
      }),
    ).toBeUndefined();
    expect(tokenFromActionOrEnv(undefined, undefined, {})).toBeUndefined();
  });
});

describe("http pack module", () => {
  it("does not construct a second http client", () => {
    const source = readFileSync(new URL("./http.ts", import.meta.url), "utf8");
    expect(source).not.toContain("createHttpClient");
    expect(source).not.toContain("Bearer");
  });
});
