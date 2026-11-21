import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
} from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { EngineError, type WidgetRenderRequest } from "./engine.ts";
import { composeRenderWidgets } from "./render-widgets.ts";

const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

function request(id: WidgetRenderRequest["id"]): WidgetRenderRequest {
  const config = parseConfig({
    yaml: `version: 1
plugins:
  github:
    widgets:
      stats: {}
`,
  });
  const options = config.plugins.github?.widgets?.stats;
  if (options === undefined) {
    throw new Error("expected stats options");
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: "ghs_test_token",
    output_action: "none",
  });
  return {
    id,
    options,
    config,
    inputs,
    capabilities: PUBLIC_CAPABILITIES,
  };
}

describe("composeRenderWidgets latest", () => {
  it("routes latest to the feed adapter", async () => {
    const feed = vi.fn(async (widget: WidgetRenderRequest) => ({
      id: widget.id,
      outcome: "render" as const,
    }));
    const github = vi.fn(async (widget: WidgetRenderRequest) => ({
      id: widget.id,
      outcome: "render" as const,
    }));
    const render = composeRenderWidgets({
      json: async (widget) => ({ id: widget.id, outcome: "render" }),
      feed,
      github,
    });

    await render(request("latest"));
    await render(request("stats"));

    expect(feed).toHaveBeenCalledOnce();
    expect(github).toHaveBeenCalledOnce();
    expect(github.mock.calls[0]?.[0].id).toBe("stats");
  });

  it("fails the run when latest has no rss adapter", () => {
    const render = composeRenderWidgets({
      json: async (widget) => ({ id: widget.id, outcome: "render" }),
      github: async (widget) => ({ id: widget.id, outcome: "render" }),
    });
    expect(() => render(request("latest"))).toThrow(EngineError);
    expect(() => render(request("latest"))).toThrow(
      /rss render adapter is not injected/,
    );
  });
});
