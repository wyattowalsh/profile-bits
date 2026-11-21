import { describe, expect, it } from "vitest";
import { parseYamlConfig } from "./parse-config.js";

describe("catalog pack defaults", () => {
  it("enables the default widget when the pack omits its widget map", () => {
    const config = parseYamlConfig(`version: 1
plugins:
  hackernews:
    user: pg
  codewars: {}
  lobsters:
    user: jcs
  crates: {}
  reddit: {}
  npm:
    package: react
  pypi:
    package: requests
  bluesky:
    user: alice.bsky.social
  devto:
    user: ben
  codeforces:
    user: tourist
`);
    expect(config.plugins.hackernews?.widgets?.["hn-karma"]).toBeDefined();
    expect(config.plugins.hackernews?.widgets?.["hn-stories"]).toBeUndefined();
    expect(config.plugins.codewars?.widgets?.["codewars-honor"]).toBeDefined();
    expect(config.plugins.codewars?.widgets?.["codewars-kata"]).toBeUndefined();
    expect(config.plugins.lobsters?.widgets?.["lobsters-karma"]).toBeDefined();
    expect(
      config.plugins.lobsters?.widgets?.["lobsters-stories"],
    ).toBeUndefined();
    expect(config.plugins.crates?.widgets?.["crates-downloads"]).toBeDefined();
    expect(config.plugins.crates?.widgets?.["crates-crate"]).toBeUndefined();
    expect(config.plugins.reddit?.widgets?.["reddit-karma"]).toBeDefined();
    expect(config.plugins.reddit?.widgets?.["reddit-posts"]).toBeUndefined();
    expect(config.plugins.npm?.widgets?.["npm-downloads"]).toBeDefined();
    expect(config.plugins.npm?.widgets?.["npm-package"]).toBeUndefined();
    expect(config.plugins.pypi?.widgets?.["pypi-downloads"]).toBeDefined();
    expect(config.plugins.pypi?.widgets?.["pypi-project"]).toBeUndefined();
    expect(config.plugins.bluesky?.widgets?.["bsky-profile"]).toBeDefined();
    expect(config.plugins.bluesky?.widgets?.["bsky-posts"]).toBeUndefined();
    expect(config.plugins.devto?.widgets?.["devto-articles"]).toBeDefined();
    expect(config.plugins.devto?.widgets?.["devto-reactions"]).toBeUndefined();
    expect(
      config.plugins.codeforces?.widgets?.["codeforces-rating"],
    ).toBeDefined();
    expect(
      config.plugins.codeforces?.widgets?.["codeforces-contests"],
    ).toBeUndefined();
  });

  it("keeps an explicit widget list", () => {
    const config = parseYamlConfig(`version: 1
plugins:
  codewars:
    widgets:
      codewars-kata: {}
  npm:
    package: react
    widgets:
      npm-package: {}
`);
    expect(config.plugins.codewars?.widgets?.["codewars-kata"]).toBeDefined();
    expect(
      config.plugins.codewars?.widgets?.["codewars-honor"],
    ).toBeUndefined();
    expect(config.plugins.npm?.widgets?.["npm-package"]).toBeDefined();
    expect(config.plugins.npm?.widgets?.["npm-downloads"]).toBeUndefined();
  });
});
