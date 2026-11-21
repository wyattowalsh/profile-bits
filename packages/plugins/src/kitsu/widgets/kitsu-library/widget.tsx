import { Frame, Pie, Text, Theme } from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";
import type { LibraryViewModel } from "./view-model.js";

export function LibraryWidget(
  props: LibraryViewModel & { theme?: WidgetTheme },
) {
  const theme = props.theme ?? "dark";
  return (
    <Theme theme={theme}>
      <Frame>
        {props.empty ? (
          <Text size={16}>{props.title}</Text>
        ) : (
          <Pie parts={props.parts} />
        )}
      </Frame>
    </Theme>
  );
}
