import { FIRST_PARTY_PLUGIN_IDS } from "@profile-bits/core";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  DYNAMIC_PLAYGROUND_PACKS,
  PREVIEW_PACK_DESCRIPTORS,
  validateEnabledWidgets,
} from "@/src/preview/preview-registry";
import PlaygroundWidgetPage, {
  generateMetadata as widgetMetadata,
  generateStaticParams as widgetParams,
} from "./[widget]/page";
import PlaygroundPackPage, { generateStaticParams as packParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));

describe("candidate playground routes", () => {
  it("uses the registered pack inventory and leaves the legacy pack directories alone", () => {
    expect(PREVIEW_PACK_DESCRIPTORS.map(({ id }) => id)).toEqual(
      FIRST_PARTY_PLUGIN_IDS,
    );
    expect(packParams().map(({ plugin }) => plugin)).toEqual(
      FIRST_PARTY_PLUGIN_IDS.slice(4),
    );
    for (const { id, widgets } of DYNAMIC_PLAYGROUND_PACKS) {
      expect(widgets.length).toBeGreaterThan(0);
      expect(widgetParams({ params: { plugin: id } })).toEqual(
        widgets.map((widget) => ({ widget })),
      );
    }
  });

  it("validates a pack-local enabled set, respecting explicit empty selection", () => {
    const allowed = ["ratings", "game"] as const;
    expect(
      validateEnabledWidgets(allowed, ["game", "ratings", "game"]),
    ).toEqual(["ratings", "game"]);
    expect(validateEnabledWidgets(allowed, [])).toEqual([]);
    expect(
      validateEnabledWidgets(allowed, ["ratings", "stats"]),
    ).toBeUndefined();
    expect(validateEnabledWidgets(allowed, "ratings")).toBeUndefined();
  });

  it("renders pack-local links and widget metadata", async () => {
    const pack = await PlaygroundPackPage({
      params: Promise.resolve({ plugin: "chess" }),
    });
    const items: ReactElement<{ children: ReactElement<{ href: string }> }>[] =
      pack.props.children.props.children;
    expect(items.map((item) => item.props.children.props.href)).toEqual([
      "/playground/chess/ratings",
      "/playground/chess/game",
    ]);

    const params = Promise.resolve({ plugin: "chess", widget: "game" });
    const widget = await PlaygroundWidgetPage({ params });
    expect(widget.props["data-widget"]).toBe("game");
    await expect(widgetMetadata({ params })).resolves.toEqual({
      title: "Playground · chess · game",
    });
  });

  it.each([
    ["chess", "stats"],
    ["__proto__", "game"],
    ["chess", "unknown"],
    ["wakatime", "coding"],
  ])(
    "rejects a dynamic route %s/%s with invalid or static identity",
    async (plugin, widget) => {
      const params = Promise.resolve({ plugin, widget });
      await expect(PlaygroundWidgetPage({ params })).rejects.toThrow("404");
    },
  );
});
