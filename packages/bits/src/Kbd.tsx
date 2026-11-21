import { useBitTheme } from "./Theme.js";

const KBD_RADIUS = 4;

export type KbdProps = {
  readonly text: string;
};

export function Kbd({ text }: KbdProps) {
  const theme = useBitTheme();
  return (
    <span
      tw="flex"
      style={{
        color: theme.text,
        backgroundColor: theme.card,
        borderColor: theme.border,
        borderWidth: 1,
        borderRadius: KBD_RADIUS,
        fontFamily: theme.font,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1,
        paddingLeft: 6,
        paddingRight: 6,
        paddingTop: 2,
        paddingBottom: 2,
      }}
    >
      {text}
    </span>
  );
}
