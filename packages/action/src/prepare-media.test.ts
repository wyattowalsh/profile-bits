import { renderCard } from "@profile-bits/renderer";
import { expect, it, vi } from "vitest";
import { createActionCardMedia } from "./prepare-media.ts";

const { load } = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@profile-bits/integrations/card-media", () => ({
  createCardMediaLoader: () => load,
}));

it("encodes approved provider image bytes in a generated SVG", async () => {
  const src = "https://avatars.githubusercontent.com/u/1?v=4";
  load.mockResolvedValueOnce(
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGM4YST5P0XkxH8GGAMASf8Io5Ls3h4AAAAASUVORK5CYII=",
      "base64",
    ),
  );
  const node = { type: "image", src, width: 32, height: 32 } as const;
  const images = await createActionCardMedia("github")(node);
  const output = await renderCard(node, "svg", { images });
  expect(load).toHaveBeenCalledExactlyOnceWith(
    new URL(src),
    expect.any(AbortSignal),
  );
  expect(output.contents).toMatch(/<image\b.*data:image\/png;base64,/);
  expect(output.contents).not.toContain(src);
});
