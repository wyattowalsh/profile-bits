import { useBitTheme } from "./Theme.js";

export type ChecklistRow = {
  readonly label: string;
  readonly done: boolean;
};

export type ChecklistProps = {
  readonly rows: readonly ChecklistRow[];
};

const DONE_MARK = "\u2713";
const OPEN_MARK = "\u25CB";

export function Checklist({ rows }: ChecklistProps) {
  const theme = useBitTheme();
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
      {rows.map((row, index) => (
        <div
          key={`${row.label}:${String(index)}`}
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
              color: row.done ? theme.accent : theme.muted,
              fontFamily: theme.font,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {row.done ? DONE_MARK : OPEN_MARK}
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
            {row.label}
          </span>
        </div>
      ))}
    </div>
  );
}
