import { Children, type ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

export type AvatarStackProps = {
  readonly children?: ReactNode;
  readonly srcs?: readonly string[];
  readonly size?: number;
  /** Maximum source slots, including the overflow badge. */
  readonly max?: number;
};

const AVATAR_STACK_SIZE = 36;
const AVATAR_MARK = "\u2588";

function resolveSize(size: number): number {
  if (!Number.isFinite(size) || size < 1) {
    return AVATAR_STACK_SIZE;
  }
  return Math.floor(size);
}

function usableSrcs(srcs: readonly string[]): string[] {
  const next: string[] = [];
  for (const src of srcs) {
    const trimmed = src.trim();
    if (trimmed !== "") {
      next.push(trimmed);
    }
  }
  return next;
}

function imageStyle(index: number, size: number, ring: string) {
  const base = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: ring,
  };
  if (index === 0) {
    return base;
  }
  return { ...base, marginLeft: -Math.round(size / 3) };
}

function frameStyle(index: number, size: number) {
  if (index === 0) {
    return { display: "flex" as const };
  }
  return { display: "flex" as const, marginLeft: -Math.round(size / 3) };
}

export function AvatarStack({
  children,
  srcs,
  size = AVATAR_STACK_SIZE,
  max,
}: AvatarStackProps) {
  const theme = useBitTheme();
  const px = resolveSize(size);
  const images = srcs !== undefined ? usableSrcs(srcs) : [];
  const limit =
    max === undefined || !Number.isFinite(max)
      ? images.length
      : Math.max(1, Math.floor(max));
  const shown = images.length > limit ? images.slice(0, limit - 1) : images;
  const extra = images.length - shown.length;
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      {srcs !== undefined ? (
        <>
          {shown.map((src, index) => (
            <img
              key={`${src}:${String(index)}`}
              src={src}
              alt=""
              width={px}
              height={px}
              style={imageStyle(index, px, theme.card)}
            />
          ))}
          {extra > 0 ? (
            <span
              style={{
                ...imageStyle(shown.length, px, theme.border),
                borderWidth: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.card,
                color: theme.muted,
                fontFamily: theme.font,
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              {`+${extra}`}
            </span>
          ) : null}
          {images.length === 0 ? (
            <span
              style={{
                color: theme.border,
                fontFamily: theme.font,
                fontSize: 1,
                lineHeight: 1,
              }}
            >
              {AVATAR_MARK}
            </span>
          ) : null}
        </>
      ) : (
        Children.map(children, (child, index) => (
          <div key={`stack-${String(index)}`} style={frameStyle(index, px)}>
            {child}
          </div>
        ))
      )}
    </div>
  );
}
