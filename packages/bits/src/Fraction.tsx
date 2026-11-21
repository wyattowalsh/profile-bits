import { useBitTheme } from "./Theme.js";

export type FractionProps = {
  readonly n: number;
  readonly d: number;
};

function formatPart(value: number): string {
  if (!Number.isFinite(value)) {
    return "\u2014";
  }
  return String(value);
}

export function Fraction({ n, d }: FractionProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.text,
        fontFamily: theme.font,
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      {`${formatPart(n)}/${formatPart(d)}`}
    </span>
  );
}
