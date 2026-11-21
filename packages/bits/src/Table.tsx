import { useBitTheme } from "./Theme.js";

export type TableProps = {
  readonly rows: readonly (readonly string[])[];
} & (
  | { readonly headers: readonly string[] }
  | { readonly columns: readonly string[] }
);

function columnCount(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): number {
  let count = headers.length;
  for (const row of rows) {
    if (row.length > count) {
      count = row.length;
    }
  }
  if (!Number.isFinite(count) || count < 1) {
    return 1;
  }
  return count;
}

function cellText(cells: readonly string[], index: number): string {
  const value = cells[index];
  return typeof value === "string" ? value : "";
}

function TableCell({
  value,
  header,
  font,
  textColor,
  mutedColor,
  headerFill,
}: {
  readonly value: string;
  readonly header: boolean;
  readonly font: string;
  readonly textColor: string;
  readonly mutedColor: string;
  readonly headerFill: string;
}) {
  const style = header
    ? {
        color: mutedColor,
        backgroundColor: headerFill,
        fontFamily: font,
        fontSize: 10,
        fontWeight: 600,
        paddingLeft: 4,
        paddingRight: 4,
        paddingTop: 2,
        paddingBottom: 2,
      }
    : {
        color: textColor,
        fontFamily: font,
        fontSize: 12,
        fontWeight: 400,
        paddingLeft: 4,
        paddingRight: 4,
        paddingTop: 2,
        paddingBottom: 2,
      };
  return <span style={style}>{value}</span>;
}

export function Table(props: TableProps) {
  const theme = useBitTheme();
  const { rows } = props;
  const headers = "headers" in props ? props.headers : props.columns;
  const columns = columnCount(headers, rows);
  const showHeader = headers.length > 0;
  return (
    <div
      tw="w-full"
      style={{
        display: "grid",
        width: "100%",
        gridTemplateColumns: `repeat(${String(columns)}, 1fr)`,
        gap: 4,
      }}
    >
      {showHeader
        ? Array.from({ length: columns }, (_, index) => (
            <TableCell
              key={`h:${String(index)}`}
              value={cellText(headers, index)}
              header
              font={theme.font}
              textColor={theme.text}
              mutedColor={theme.muted}
              headerFill={theme.card}
            />
          ))
        : null}
      {rows.map((row, rowIndex) =>
        Array.from({ length: columns }, (_, index) => (
          <TableCell
            key={`r:${String(rowIndex)}:${String(index)}`}
            value={cellText(row, index)}
            header={false}
            font={theme.font}
            textColor={theme.text}
            mutedColor={theme.muted}
            headerFill={theme.card}
          />
        )),
      )}
    </div>
  );
}
