import { useBitTheme } from "./Theme.js";

export type BracketProps = {
  readonly pairs: readonly (readonly string[])[];
};

const PAIR_MARK = "\u2013";

export function Bracket({ pairs }: BracketProps) {
  const theme = useBitTheme();
  const nameStyle = {
    color: theme.text,
    fontFamily: theme.font,
    fontSize: 14,
    fontWeight: 600,
  };
  const markStyle = {
    color: theme.muted,
    fontFamily: theme.font,
    fontSize: 12,
    fontWeight: 400,
  };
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
      {pairs.map((pair, row) => (
        <div
          key={`pair-${String(row)}`}
          tw="flex flex-row items-center"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            width: "100%",
            borderLeftWidth: 2,
            borderLeftColor: theme.border,
            paddingLeft: 8,
          }}
        >
          {pair.flatMap((name, slot) => {
            const nameNode = (
              <span
                key={`name-${String(row)}-${String(slot)}`}
                tw="flex"
                style={nameStyle}
              >
                {name}
              </span>
            );
            if (slot === 0) {
              return [nameNode];
            }
            return [
              <span
                key={`mark-${String(row)}-${String(slot)}`}
                tw="flex"
                style={markStyle}
              >
                {PAIR_MARK}
              </span>,
              nameNode,
            ];
          })}
        </div>
      ))}
    </div>
  );
}
