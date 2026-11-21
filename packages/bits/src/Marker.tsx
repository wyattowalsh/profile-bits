import { useBitTheme } from "./Theme.js";

export type MarkerProps = {
  readonly label: string;
  readonly value?: string;
};

const MARKER_POINT = 8;
const MARKER_MARK = "\u25CF";

export function Marker({ label, value }: MarkerProps) {
  const theme = useBitTheme();
  const caption = value !== undefined && value !== "" ? value : "";
  return (
    <div
      tw="flex flex-row items-center"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      <span
        tw="flex"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: MARKER_POINT,
          height: MARKER_POINT,
          borderRadius: MARKER_POINT / 2,
          backgroundColor: theme.accent,
          color: theme.accent,
          fontFamily: theme.font,
          fontSize: MARKER_POINT,
          fontWeight: 700,
          lineHeight: 1,
        }}
      >
        {MARKER_MARK}
      </span>
      <span
        tw="flex"
        style={{
          color: theme.text,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      {caption !== "" ? (
        <span
          tw="flex"
          style={{
            color: theme.muted,
            fontFamily: theme.font,
            fontSize: 12,
            fontWeight: 400,
          }}
        >
          {caption}
        </span>
      ) : null}
    </div>
  );
}
