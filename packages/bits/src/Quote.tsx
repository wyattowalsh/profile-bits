import { useBitTheme } from "./Theme.js";

export type QuoteProps = {
  readonly text: string;
  readonly attribution?: string;
};

export function Quote({ text, attribution }: QuoteProps) {
  const theme = useBitTheme();
  const credit = attribution?.trim() ?? "";
  return (
    <div
      tw="flex flex-row"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "stretch",
        gap: 8,
        width: "100%",
      }}
    >
      <div
        style={{
          width: 3,
          alignSelf: "stretch",
          backgroundColor: theme.accent,
          borderRadius: 2,
        }}
      />
      <div
        tw="flex flex-col"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <span
          style={{
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 14,
            fontWeight: 400,
          }}
        >
          {text}
        </span>
        {credit !== "" ? (
          <span
            style={{
              color: theme.muted,
              fontFamily: theme.font,
              fontSize: 12,
              fontWeight: 400,
            }}
          >
            {credit}
          </span>
        ) : null}
      </div>
    </div>
  );
}
