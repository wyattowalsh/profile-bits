import { Frame, Stat, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { TotalsViewModel } from "./view-model.js";

export function TotalsWidget(props: TotalsViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Stat label="Distance" value={props.value} />
        )}
      </Frame>
    </Theme>
  );
}
