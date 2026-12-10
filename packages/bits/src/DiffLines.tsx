import { readableInk, type ThemePalette } from "@profile-bits/themes";
import { useBitTheme } from "./Theme.js";

export type DiffKind = "add" | "del" | "ctx";

export type DiffLine = {
  readonly text: string;
  readonly kind: DiffKind;
};

export type DiffLinesProps = {
  readonly lines: readonly DiffLine[];
};

type DiffPaint = {
  readonly backgroundColor: string;
  readonly color: string;
  readonly mark: string;
};

function paint(kind: DiffKind, theme: ThemePalette): DiffPaint {
  switch (kind) {
    case "add":
      return {
        backgroundColor: theme.accent,
        color: readableInk(theme.accent, theme.bg),
        mark: "+",
      };
    case "del":
      return {
        backgroundColor: theme.border,
        color: theme.text,
        mark: "-",
      };
    case "ctx":
      return {
        backgroundColor: theme.card,
        color: theme.muted,
        mark: "",
      };
    default: {
      const unreachable: never = kind;
      throw new Error(`Unknown diff kind: ${String(unreachable)}`);
    }
  }
}

export function DiffLines({ lines }: DiffLinesProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        width: "100%",
      }}
    >
      {lines.map((line, index) => {
        const painted = paint(line.kind, theme);
        const ink = {
          color: painted.color,
          fontFamily: theme.font,
          fontSize: 12,
          fontWeight: 600,
        };
        return (
          <div
            key={`${line.kind}:${line.text}:${String(index)}`}
            tw="flex flex-row items-center"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              width: "100%",
              backgroundColor: painted.backgroundColor,
              color: painted.color,
              fontFamily: theme.font,
              fontSize: 12,
              fontWeight: 600,
              paddingLeft: 6,
              paddingRight: 6,
              paddingTop: 2,
              paddingBottom: 2,
            }}
          >
            {painted.mark !== "" ? (
              <span tw="flex" style={ink}>
                {painted.mark}
              </span>
            ) : null}
            <span tw="flex" style={ink}>
              {line.text}
            </span>
          </div>
        );
      })}
    </div>
  );
}
