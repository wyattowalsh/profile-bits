import { LATEST_LIMIT_DEFAULT, type WidgetId } from "@profile-bits/core";
import type { Node, WidgetTheme } from "@profile-bits/renderer";
import chessGames from "../../../../../packages/integrations/src/chesscom/fixtures/games-month.json";
import chessStats from "../../../../../packages/integrations/src/chesscom/fixtures/stats.json";
import type { ChesscomDump } from "../../../../../packages/integrations/src/chesscom/payload";
import type { LeetcodeDump } from "../../../../../packages/integrations/src/leetcode/payload";
import spotifyPlaying from "../../../../../packages/integrations/src/spotify/fixtures/currently-playing.json";
import spotifyTop from "../../../../../packages/integrations/src/spotify/fixtures/top-tracks.json";
import type { SpotifyDump } from "../../../../../packages/integrations/src/spotify/payload";
import steamSummaries from "../../../../../packages/integrations/src/steam/fixtures/summaries.json";
import type { SteamDump } from "../../../../../packages/integrations/src/steam/payload";
import wakatimeWeek from "../../../../../packages/integrations/src/wakatime/fixtures/last_7_days.json";
import { WakatimeStatsEnvelopeSchema } from "../../../../../packages/integrations/src/wakatime/payload";
import { buildGameCard } from "../../../../../packages/plugins/src/chess/widgets/game/render";
import { buildRatingsCard } from "../../../../../packages/plugins/src/chess/widgets/ratings/render";
import { buildHeatmapCard } from "../../../../../packages/plugins/src/leetcode/widgets/heatmap/render";
import { buildSolvedCard } from "../../../../../packages/plugins/src/leetcode/widgets/solved/render";
import { buildLatestCard } from "../../../../../packages/plugins/src/rss/widgets/latest/render";
import { buildNowPlayingCard } from "../../../../../packages/plugins/src/spotify/widgets/now-playing/render";
import { buildTopCard } from "../../../../../packages/plugins/src/spotify/widgets/top/render";
import { buildPlayerCard } from "../../../../../packages/plugins/src/steam/widgets/player/render";
import { buildRecentCard } from "../../../../../packages/plugins/src/steam/widgets/recent/render";
import { buildSliceCard } from "../../../../../packages/plugins/src/wakatime/slice-render";
import { loadRssPreviewItems } from "./rss-fixtures";

const WAKATIME = WakatimeStatsEnvelopeSchema.parse(wakatimeWeek).data;

const CHESS = {
  source: "chesscom",
  dump: { stats: chessStats, recent: chessGames },
} satisfies {
  source: "chesscom";
  dump: Pick<ChesscomDump, "stats" | "recent">;
};

const LEETCODE = {
  matchedUser: {
    username: "octocat",
    submitStatsGlobal: {
      acSubmissionNum: [
        { difficulty: "All", count: 123 },
        { difficulty: "Easy", count: 74 },
        { difficulty: "Medium", count: 41 },
        { difficulty: "Hard", count: 8 },
      ],
    },
  },
  userCalendar: {
    submissionCalendar: '{"1700000000":2,"1700086400":5,"1700345600":1}',
  },
} satisfies LeetcodeDump;

/** Project the text fields so fixture cards never reference remote album art. */
function localTrack(track: {
  name: string;
  artists: readonly { name: string }[];
  album: { name: string };
}) {
  return {
    name: track.name,
    artists: track.artists.map(({ name }) => ({ name })),
    album: { name: track.album.name },
  };
}

const SPOTIFY = {
  currently_playing: {
    is_playing: spotifyPlaying.is_playing,
    item: localTrack(spotifyPlaying.item),
  },
  recently_played: { items: [] },
  top_tracks: { items: spotifyTop.items.map(localTrack) },
} satisfies SpotifyDump;

const STEAM = {
  GetPlayerSummaries: {
    response: {
      players: steamSummaries.response.players.map(({ personaname }) => ({
        personaname,
        personastate: 1,
      })),
    },
  },
  GetRecentlyPlayedGames: {
    response: {
      total_count: 2,
      games: [
        { appid: 70, name: "Half-Life", playtime_forever: 90 },
        { appid: 620, name: "Portal 2", playtime_forever: 240 },
      ],
    },
  },
} satisfies SteamDump;

/** Render the additional original-pack cards from local provider fixtures. */
export async function originalPackPreviewNode(
  widget: WidgetId,
  theme?: WidgetTheme,
): Promise<Node | undefined> {
  switch (widget) {
    case "editors":
    case "projects":
    case "os":
    case "langs":
      return buildSliceCard({ id: widget, payload: WAKATIME, theme });
    case "latest":
      return (
        await buildLatestCard({
          items: loadRssPreviewItems(),
          limit: LATEST_LIMIT_DEFAULT,
          theme,
        })
      ).node;
    case "now-playing":
      return buildNowPlayingCard({ payload: SPOTIFY, theme });
    case "top":
      return buildTopCard({ payload: SPOTIFY, theme });
    case "solved":
      return buildSolvedCard({ payload: LEETCODE, theme });
    case "heatmap":
      return buildHeatmapCard({ payload: LEETCODE, theme });
    case "ratings":
      return buildRatingsCard({ payload: CHESS, theme });
    case "game":
      return buildGameCard({ payload: CHESS, theme });
    case "player":
      return buildPlayerCard({ payload: STEAM, theme });
    case "recent":
      return buildRecentCard({ payload: STEAM, theme });
    default:
      return undefined;
  }
}
