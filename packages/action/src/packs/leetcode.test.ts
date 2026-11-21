import { Buffer } from "node:buffer";
import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
} from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { createLeetcodeClient } from "../../../integrations/src/leetcode/client.ts";
import type { WidgetRenderRequest } from "../engine.ts";
import {
  createLeetcodeRenderWidget,
  type LeetcodeDumpClient,
} from "./leetcode.ts";

const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

function configYaml(user?: string): string {
  const userLine = user === undefined ? "" : `\n    user: ${user}`;
  return `version: 1
format: svg
plugins:
  leetcode:${userLine}
    widgets:
      solved: {}
      heatmap: {}
`;
}

function request(
  id: "solved" | "heatmap",
  yaml = configYaml("leetuser"),
  actionUser?: string,
): WidgetRenderRequest {
  const config = parseConfig({ yaml });
  const options = config.plugins.leetcode?.widgets?.[id];
  if (options === undefined) {
    throw new Error(`expected ${id} options`);
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: "ghs_test_token",
    output_action: "none",
    ...(actionUser === undefined ? {} : { user: actionUser }),
  });
  return {
    id,
    options,
    config,
    inputs,
    capabilities: PUBLIC_CAPABILITIES,
    theme: "dark",
  };
}

function graphqlBody(): unknown {
  return {
    data: {
      matchedUser: {
        username: "leetuser",
        submitStatsGlobal: {
          acSubmissionNum: [{ difficulty: "All", count: 3, submissions: 4 }],
        },
      },
      userCalendar: { submissionCalendar: { "1700000000": 1 } },
    },
  };
}

describe("createLeetcodeRenderWidget", () => {
  it.each(["solved", "heatmap"] as const)(
    "renders %s with a custom filename and PNG bytes",
    async (id) => {
      const client = createLeetcodeClient({
        fetch: async () => new Response(JSON.stringify(graphqlBody())),
      });
      const render = createLeetcodeRenderWidget({ client });
      const base = request(id);
      const filename = `${id}-card`;

      const result = await render({
        ...base,
        config: { ...base.config, format: "png" },
        options: { ...base.options, filename },
      });

      expect(result.outcome).toBe("render");
      expect(result.files).toHaveLength(1);
      const file = result.files?.[0];
      expect(file?.path).toBe(`${filename}.png`);
      if (!(file?.contents instanceof Uint8Array)) {
        throw new Error("expected raster bytes");
      }
      const bytes = Buffer.from(file.contents);
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16)).toBe(480);
      expect(bytes.readUInt32BE(20)).toBe(160);
    },
  );

  it("shares one dump and sends no Authorization header", async () => {
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        expect(headers.get("authorization")).toBeNull();
        expect(JSON.stringify(init ?? {})).not.toContain("Bearer");
        expect(String(_input)).toBe("https://leetcode.com/graphql");
        expect(init?.method).toBe("POST");
        return new Response(JSON.stringify(graphqlBody()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    );
    const render = createLeetcodeRenderWidget({
      client: createLeetcodeClient({ fetch: fetchImpl }),
    });

    const solved = await render(request("solved"));
    const heatmap = await render(request("heatmap"));

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(solved).toMatchObject({
      id: "solved",
      outcome: "render",
      files: [{ path: "solved.svg" }],
    });
    expect(heatmap).toMatchObject({
      id: "heatmap",
      outcome: "render",
      files: [{ path: "heatmap.svg" }],
    });
    expect(String(solved.files?.[0]?.contents)).toMatch(/width="480"/);
  });

  it("fail_widget before fetch when the username is blank", async () => {
    const fetchDump = vi.fn<LeetcodeDumpClient["fetchDump"]>();
    const render = createLeetcodeRenderWidget({ client: { fetchDump } });

    await expect(
      render(request("solved", configYaml(), undefined)),
    ).resolves.toEqual({ id: "solved", outcome: "fail_widget" });
    expect(fetchDump).not.toHaveBeenCalled();
  });

  it("uses the Action user when yaml user is omitted", async () => {
    const fetchDump = vi.fn<LeetcodeDumpClient["fetchDump"]>(async () => ({
      matchedUser: {
        submitStatsGlobal: {
          acSubmissionNum: [{ difficulty: "Easy", count: 1 }],
        },
      },
    }));
    const render = createLeetcodeRenderWidget({ client: { fetchDump } });

    await render(request("solved", configYaml(), "octocat"));

    expect(fetchDump).toHaveBeenCalledWith("octocat");
  });
});
