import { useBitTheme } from "./Theme.js";

export type FileTreeEntry = {
  readonly name: string;
  readonly depth: number;
};

export type FileTreeProps = {
  readonly entries: readonly FileTreeEntry[];
};

const FILE_TREE_INDENT = 12;

function indentFor(depth: number): number {
  if (!Number.isFinite(depth) || depth <= 0) {
    return 0;
  }
  return Math.floor(depth) * FILE_TREE_INDENT;
}

export function FileTree({ entries }: FileTreeProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        width: "100%",
      }}
    >
      {entries.map((entry, index) => (
        <span
          key={`${entry.name}:${String(index)}`}
          tw="flex"
          style={{
            paddingLeft: indentFor(entry.depth),
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {entry.name}
        </span>
      ))}
    </div>
  );
}
