import { contrastRatio } from "./contrast.ts";
import type { ThemePalette } from "./types.ts";

export type PaletteContrastRow = {
  fg: string;
  bg: string;
  ratio: number;
  aa: boolean;
};

const AA_MIN_RATIO = 4.5;

function row(
  fg: string,
  bg: string,
  ...underlays: string[]
): PaletteContrastRow {
  const ratio = Math.min(
    contrastRatio(fg, bg, ...underlays, "#ffffff"),
    contrastRatio(fg, bg, ...underlays, "#000000"),
  );
  return {
    fg,
    bg,
    ratio,
    aa: ratio >= AA_MIN_RATIO,
  };
}

export function paletteContrastReport(
  palette: ThemePalette,
): PaletteContrastRow[] {
  return [
    row(palette.text, palette.bg),
    row(palette.muted, palette.bg),
    row(palette.accent, palette.bg),
    row(palette.text, palette.card, palette.bg),
    row(palette.muted, palette.card, palette.bg),
    row(palette.accent, palette.card, palette.bg),
    row("#ffffff", palette.accent, palette.card, palette.bg),
    row("#000000", palette.accent, palette.card, palette.bg),
  ];
}
