import { Children, type ReactNode } from "react";
import { useBitTheme } from "./Theme.js";

export type AvatarStackProps = {
  readonly children?: ReactNode;
  readonly srcs?: readonly string[];
  readonly size?: number;
};

const AVATAR_STACK_SIZE = 36;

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
}: AvatarStackProps) {
  const theme = useBitTheme();
  const px = resolveSize(size);
  const images = srcs !== undefined ? usableSrcs(srcs) : [];
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      {srcs !== undefined
        ? images.map((src, index) => (
            <img
              key={`${src}:${String(index)}`}
              src={src}
              alt=""
              width={px}
              height={px}
              style={imageStyle(index, px, theme.card)}
            />
          ))
        : Children.map(children, (child, index) => (
            <div key={`stack-${String(index)}`} style={frameStyle(index, px)}>
              {child}
            </div>
          ))}
    </div>
  );
}
