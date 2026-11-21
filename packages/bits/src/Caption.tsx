import { useBitTheme } from "./Theme.js";

export type CaptionProps = {
  readonly text: string;
};

function oneLine(text: string): string {
  return text.replace(/[\r\n]+/g, " ");
}

export function Caption({ text }: CaptionProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.muted,
        fontFamily: theme.font,
        fontSize: 12,
        fontWeight: 400,
        whiteSpace: "nowrap",
        overflow: "hidden",
      }}
    >
      {oneLine(text)}
    </span>
  );
}
