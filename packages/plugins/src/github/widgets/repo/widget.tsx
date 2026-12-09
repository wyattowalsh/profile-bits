import {
  Avatar,
  Chip,
  Divider,
  Frame,
  Muted,
  Row,
  Stack,
  Stat,
  Text,
  Theme,
} from "@profile-bits/bits";
import type { WidgetTheme } from "@profile-bits/renderer";

export const NO_REPO_DATA = "No repo data";

export type RepoChip = {
  label: string;
  value: string;
};

export function RepoWidget({
  fullName,
  avatarUrl,
  description,
  topics,
  chips,
  empty = false,
  theme = "dark",
}: {
  fullName: string;
  avatarUrl?: string;
  description?: string;
  topics?: readonly string[];
  chips: readonly RepoChip[];
  empty?: boolean;
  theme?: WidgetTheme;
}) {
  return (
    <Theme theme={theme}>
      <Frame>
        {empty ? (
          <Stack gap={8}>
            <Muted>{NO_REPO_DATA}</Muted>
          </Stack>
        ) : (
          <Stack gap={6}>
            <Row gap={10}>
              {avatarUrl !== undefined && avatarUrl !== "" ? (
                <Avatar src={avatarUrl} size={36} />
              ) : null}
              <Text size={16}>{fullName}</Text>
            </Row>
            {description ? <Muted>{description}</Muted> : null}
            {topics && topics.length > 0 ? (
              <Muted size={11}>{topics.join(" · ")}</Muted>
            ) : null}
            <Divider />
            <Row gap={12}>
              {chips.map((chip) => (
                <Chip key={chip.label}>
                  <Stat label={chip.label} value={chip.value} />
                </Chip>
              ))}
            </Row>
          </Stack>
        )}
      </Frame>
    </Theme>
  );
}
