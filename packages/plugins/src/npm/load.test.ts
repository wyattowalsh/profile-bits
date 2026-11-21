import { describe, expect, it, vi } from "vitest";
import { loadNpmDump } from "./load.js";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("loadNpmDump", () => {
  it("loads by package name and does not send Authorization", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        expect(init).toMatchObject({ redirect: "error" });
        expect(JSON.stringify(init?.headers ?? {})).not.toContain(
          "Authorization",
        );
        if (url.includes("api.npmjs.org/downloads/range/last-month/react")) {
          return jsonResponse({
            downloads: [{ day: "2026-10-01", downloads: 2 }],
            package: "react",
          });
        }
        if (url === "https://registry.npmjs.org/react") {
          return jsonResponse({
            name: "react",
            "dist-tags": { latest: "19.0.0" },
          });
        }
        throw new Error(`unexpected ${url}`);
      },
    );
    const dump = await loadNpmDump("react", { fetch: fetchImpl });
    expect(dump.package).toBe("react");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not fetch when the package name is blank", async () => {
    const fetchImpl = vi.fn();
    await expect(loadNpmDump("  ", { fetch: fetchImpl })).rejects.toMatchObject(
      {
        outcome: "fail_widget",
      },
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
