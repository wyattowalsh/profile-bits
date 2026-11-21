import { useBitTheme } from "./Theme.js";

export type OrbitProps = {
  readonly labels: readonly string[];
};

export function Orbit({ labels }: OrbitProps) {
  const theme = useBitTheme();
  return (
    <div
      tw="flex flex-col items-center"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        width: "100%",
      }}
    >
      {labels.map((label, index) => (
        <span
          key={`${label}:${String(index)}`}
          tw="flex"
          style={{
            color: theme.text,
            fontFamily: theme.font,
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {label}
        </span>
      ))}
    </div>
  );
}
