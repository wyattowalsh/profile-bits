import { useBitTheme } from "./Theme.js";

export type FlagProps = {
  readonly mark?: string;
  readonly src?: string;
  readonly alt?: string;
  readonly size?: number;
};

const FLAG_SIZE = 16;
const FLAG_RADIUS = 2;
const FLAG_FALLBACK = "\u25CF";

function flagSize(size: number): number {
  if (!Number.isFinite(size) || size < 1) {
    return FLAG_SIZE;
  }
  return Math.floor(size);
}

function flagMark(mark: string): string {
  if (mark.trim() === "") {
    return FLAG_FALLBACK;
  }
  return mark;
}

export function Flag({
  mark = "",
  src,
  alt = "",
  size = FLAG_SIZE,
}: FlagProps) {
  const theme = useBitTheme();
  const edge = flagSize(size);
  if (typeof src === "string" && src !== "") {
    return (
      <img
        src={src}
        alt={alt}
        width={edge}
        height={edge}
        style={{
          width: edge,
          height: edge,
          borderRadius: FLAG_RADIUS,
          borderWidth: 1,
          borderColor: theme.border,
        }}
      />
    );
  }
  return (
    <span
      tw="flex"
      style={{
        color: theme.text,
        fontFamily: theme.font,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {flagMark(mark)}
    </span>
  );
}
