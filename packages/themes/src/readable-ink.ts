import { contrastRatio } from "./contrast.ts";

/** Account for the card backdrop when the fill is translucent. */
export function readableInk(
  fill: string,
  background?: string,
): "#ffffff" | "#000000" {
  const contrast = (ink: string) =>
    background === undefined
      ? contrastRatio(ink, fill)
      : Math.min(
          contrastRatio(ink, fill, background, "#ffffff"),
          contrastRatio(ink, fill, background, "#000000"),
        );
  const vsWhite = contrast("#ffffff");
  const vsBlack = contrast("#000000");
  return vsWhite > vsBlack ? "#ffffff" : "#000000";
}
