import { readableInk } from "@profile-bits/themes";
import { useBitTheme } from "./Theme.js";

export type StepsProps = {
  readonly steps: readonly string[];
};

const STEP_BADGE = 18;

export function Steps({ steps }: StepsProps) {
  const theme = useBitTheme();
  const ink = readableInk(theme.accent, theme.bg);
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        width: "100%",
      }}
    >
      {steps.map((step, index) => (
        <div
          key={`${step}:${String(index)}`}
          tw="flex flex-row items-center"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            width: "100%",
          }}
        >
          <span
            tw="flex"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: STEP_BADGE,
              height: STEP_BADGE,
              borderRadius: STEP_BADGE / 2,
              backgroundColor: theme.accent,
              color: ink,
              fontFamily: theme.font,
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {String(index + 1)}
          </span>
          <span
            tw="flex"
            style={{
              color: theme.text,
              fontFamily: theme.font,
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {step}
          </span>
        </div>
      ))}
    </div>
  );
}
