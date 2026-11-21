import { Frame, Sparkline, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { SparkViewModel } from "./view-model.js";

export function SparkWidget(props: SparkViewModel & { theme?: WidgetTheme }) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Sparkline values={props.values} label={props.label} height={64} />
        )}
      </Frame>
    </Theme>
  );
}
