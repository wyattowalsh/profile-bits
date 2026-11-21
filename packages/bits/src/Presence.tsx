import type { ThemePalette } from "@profile-bits/themes";
import { useBitTheme } from "./Theme.js";

export type PresenceStatus = "online" | "away" | "offline";

export type PresenceProps = {
  readonly status?: PresenceStatus;
};

const PRESENCE_SIZE = 8;
const PRESENCE_MARK = "\u25CF";

function presenceFill(status: PresenceStatus, theme: ThemePalette): string {
  switch (status) {
    case "online":
      return theme.accent;
    case "away":
      return theme.muted;
    case "offline":
      return theme.border;
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

export function Presence({ status = "offline" }: PresenceProps) {
  const theme = useBitTheme();
  const fill = presenceFill(status, theme);
  return (
    <div
      tw="flex"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: PRESENCE_SIZE,
        height: PRESENCE_SIZE,
        borderRadius: 999,
        backgroundColor: fill,
        color: fill,
        fontFamily: theme.font,
        fontSize: PRESENCE_SIZE,
        lineHeight: 1,
      }}
    >
      {PRESENCE_MARK}
    </div>
  );
}
