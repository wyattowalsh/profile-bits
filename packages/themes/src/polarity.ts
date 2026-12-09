import { contrastRatio } from "./contrast.ts";
import type { ThemePolarity } from "./types.ts";

export function polarityFromHex(bg: string): ThemePolarity {
  const vsWhite = contrastRatio("#ffffff", bg);
  const vsBlack = contrastRatio("#000000", bg);
  if (vsWhite === vsBlack) {
    throw new Error("Unable to determine theme polarity from background");
  }
  return vsWhite > vsBlack ? "dark" : "light";
}
