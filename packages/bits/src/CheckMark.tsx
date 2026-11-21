import { useBitTheme } from "./Theme.js";

export type CheckMarkProps = {
  readonly done: boolean;
};

const CHECK_DONE = "\u2713";
const CHECK_OPEN = "\u25CB";

export function CheckMark({ done }: CheckMarkProps) {
  const theme = useBitTheme();
  const mark = done ? CHECK_DONE : CHECK_OPEN;
  const ink = done ? theme.accent : theme.muted;
  const weight = done ? 700 : 400;
  return (
    <span
      tw="flex"
      style={{
        color: ink,
        fontFamily: theme.font,
        fontSize: 14,
        fontWeight: weight,
        lineHeight: 1,
      }}
    >
      {mark}
    </span>
  );
}
