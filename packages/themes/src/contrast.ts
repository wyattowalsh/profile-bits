import { parseHex, type Rgba } from "./hex.ts";

type Rgb = Omit<Rgba, "a">;

function linearChannel(value: number): number {
  const srgb = value / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance({ r, g, b }: Rgb): number {
  return (
    0.2126 * linearChannel(r) +
    0.7152 * linearChannel(g) +
    0.0722 * linearChannel(b)
  );
}

function composite(foreground: Rgba, background: Rgb): Rgb {
  const alpha = foreground.a / 255;
  return {
    r: foreground.r * alpha + background.r * (1 - alpha),
    g: foreground.g * alpha + background.g * (1 - alpha),
    b: foreground.b * alpha + background.b * (1 - alpha),
  };
}

/** Underlays are ordered from immediately behind the background to furthest away. */
export function contrastRatio(
  foreground: string,
  background: string,
  ...underlays: string[]
): number {
  const backdrop = underlays.reduceRight<Rgb>(
    (surface, color) => composite(parseHex(color), surface),
    { r: 255, g: 255, b: 255 },
  );
  const backgroundColor = composite(parseHex(background), backdrop);
  const left = relativeLuminance(
    composite(parseHex(foreground), backgroundColor),
  );
  const right = relativeLuminance(backgroundColor);
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}
