import type { WidgetId } from "@profile-bits/core";
import type { Node, WidgetTheme } from "@profile-bits/renderer";
import blueskyFeed from "../../../../../packages/integrations/src/bluesky/fixtures/feed.json";
import blueskyProfile from "../../../../../packages/integrations/src/bluesky/fixtures/profile.json";
import {
  type BlueskyDump,
  parseBlueskyPosts,
  parseBlueskyProfile,
} from "../../../../../packages/integrations/src/bluesky/payload";
import type { CodeforcesDump } from "../../../../../packages/integrations/src/codeforces/payload";
import type { CodewarsDump } from "../../../../../packages/integrations/src/codewars/payload";
import type { CratesDump } from "../../../../../packages/integrations/src/crates/payload";
import devtoArticles from "../../../../../packages/integrations/src/devto/fixtures/articles.json";
import devtoUser from "../../../../../packages/integrations/src/devto/fixtures/user.json";
import {
  type DevtoDump,
  parseDevtoArticles,
  parseDevtoUser,
} from "../../../../../packages/integrations/src/devto/payload";
import hackernewsStory from "../../../../../packages/integrations/src/hackernews/fixtures/story.json";
import hackernewsUser from "../../../../../packages/integrations/src/hackernews/fixtures/user.json";
import {
  type HackernewsDump,
  parseHackernewsStory,
  parseHackernewsUser,
} from "../../../../../packages/integrations/src/hackernews/payload";
import type { LobstersDump } from "../../../../../packages/integrations/src/lobsters/payload";
import type { NpmDump } from "../../../../../packages/integrations/src/npm/payload";
import type { PypiDump } from "../../../../../packages/integrations/src/pypi/payload";
import redditAbout from "../../../../../packages/integrations/src/reddit/fixtures/about.json";
import redditSubmitted from "../../../../../packages/integrations/src/reddit/fixtures/submitted.json";
import {
  parseRedditDump,
  postsFromSubmitted,
} from "../../../../../packages/integrations/src/reddit/payload";
import { buildPostsCard as buildBlueskyPosts } from "../../../../../packages/plugins/src/bluesky/widgets/bsky-posts/render";
import { buildProfileCard as buildBlueskyProfile } from "../../../../../packages/plugins/src/bluesky/widgets/bsky-profile/render";
import { buildContestsCard as buildCodeforcesContests } from "../../../../../packages/plugins/src/codeforces/widgets/codeforces-contests/render";
import { buildRatingCard as buildCodeforcesRating } from "../../../../../packages/plugins/src/codeforces/widgets/codeforces-rating/render";
import { buildHonorCard as buildCodewarsHonor } from "../../../../../packages/plugins/src/codewars/widgets/codewars-honor/render";
import { buildKataCard as buildCodewarsKata } from "../../../../../packages/plugins/src/codewars/widgets/codewars-kata/render";
import { buildCrateCard } from "../../../../../packages/plugins/src/crates/widgets/crates-crate/render";
import { buildDownloadsCard as buildCratesDownloads } from "../../../../../packages/plugins/src/crates/widgets/crates-downloads/render";
import { buildArticlesCard as buildDevtoArticles } from "../../../../../packages/plugins/src/devto/widgets/devto-articles/render";
import { buildReactionsCard as buildDevtoReactions } from "../../../../../packages/plugins/src/devto/widgets/devto-reactions/render";
import { buildKarmaCard as buildHackernewsKarma } from "../../../../../packages/plugins/src/hackernews/widgets/hn-karma/render";
import { buildStoriesCard as buildHackernewsStories } from "../../../../../packages/plugins/src/hackernews/widgets/hn-stories/render";
import { buildKarmaCard as buildLobstersKarma } from "../../../../../packages/plugins/src/lobsters/widgets/lobsters-karma/render";
import { buildStoriesCard as buildLobstersStories } from "../../../../../packages/plugins/src/lobsters/widgets/lobsters-stories/render";
import { buildDownloadsCard as buildNpmDownloads } from "../../../../../packages/plugins/src/npm/widgets/npm-downloads/render";
import { buildPackageCard as buildNpmPackage } from "../../../../../packages/plugins/src/npm/widgets/npm-package/render";
import { buildDownloadsCard as buildPypiDownloads } from "../../../../../packages/plugins/src/pypi/widgets/pypi-downloads/render";
import { buildProjectCard as buildPypiProject } from "../../../../../packages/plugins/src/pypi/widgets/pypi-project/render";
import { buildRedditKarmaCard } from "../../../../../packages/plugins/src/reddit/widgets/reddit-karma/render";
import { buildRedditPostsCard } from "../../../../../packages/plugins/src/reddit/widgets/reddit-posts/render";

function requireFixture<T>(fixture: T | null, name: string): T {
  if (fixture === null) {
    throw new Error(`Invalid ${name} preview fixture`);
  }
  return fixture;
}

const hackernews: HackernewsDump = {
  user: requireFixture(parseHackernewsUser(hackernewsUser), "Hacker News user"),
  stories: [
    requireFixture(parseHackernewsStory(hackernewsStory), "Hacker News story"),
  ],
};
const codewars: CodewarsDump = {
  username: "some_user",
  honor: 544,
  ranks: {
    overall: { rank: -3, name: "3 kyu", score: 2116 },
    languages: {
      javascript: { rank: -3, name: "3 kyu", score: 1819 },
      ruby: { rank: -4, name: "4 kyu", score: 1005 },
    },
  },
};
const lobsters: LobstersDump = {
  username: "jcs",
  karma: 1234,
  stories: [
    { title: "A field guide to small compilers", score: 14 },
    { title: "Exploring SQLite page layouts", score: 8 },
  ],
};
const crates: CratesDump = {
  crate: {
    name: "serde",
    downloads: 200,
    recent_downloads: 40,
    newest_version: "1.0.1",
    description: "Serialization framework",
  },
  versions: [{ downloads: 20 }, { downloads: 32 }, { downloads: 40 }],
};
const reddit = requireFixture(
  parseRedditDump({
    about: redditAbout,
    posts: postsFromSubmitted(redditSubmitted),
  }),
  "Reddit",
);
const npm: NpmDump = {
  package: "react",
  downloads: {
    downloads: [
      { day: "2026-10-01", downloads: 730 },
      { day: "2026-10-02", downloads: 950 },
      { day: "2026-10-03", downloads: 840 },
    ],
  },
  registry: {
    name: "react",
    license: "MIT",
    description: "A JavaScript library for user interfaces",
    "dist-tags": { latest: "19.0.0" },
  },
};
const pypi: PypiDump = {
  package: "requests",
  recent: { data: { last_day: 10, last_week: 42, last_month: 80 } },
  project: {
    info: {
      name: "requests",
      version: "2.32.3",
      summary: "Python HTTP for Humans.",
      yanked: false,
    },
  },
};
const bluesky: BlueskyDump = {
  // The profile fixture has a remote avatar. The preview uses its text and counts.
  profile: requireFixture(
    parseBlueskyProfile({ ...blueskyProfile, avatar: undefined }),
    "Bluesky profile",
  ),
  posts: parseBlueskyPosts(blueskyFeed),
};
const devto: DevtoDump = {
  user: requireFixture(parseDevtoUser(devtoUser), "DEV user"),
  articles: requireFixture(parseDevtoArticles(devtoArticles), "DEV articles"),
};
const codeforces: CodeforcesDump = {
  user: {
    handle: "tourist",
    rating: 3650,
    maxRating: 3979,
    rank: "legendary grandmaster",
  },
  contests: [
    {
      contestId: 1,
      contestName: "Round 1",
      rank: 1,
      ratingUpdateTimeSeconds: Date.UTC(2026, 2, 15, 12) / 1000,
    },
  ],
};

type PreviewBuilder = (theme?: WidgetTheme) => Promise<Node>;

const builders: Partial<Record<WidgetId, PreviewBuilder>> = {
  "hn-karma": (theme) => buildHackernewsKarma({ payload: hackernews, theme }),
  "hn-stories": (theme) =>
    buildHackernewsStories({ payload: hackernews, theme }),
  "codewars-honor": (theme) => buildCodewarsHonor({ payload: codewars, theme }),
  "codewars-kata": (theme) => buildCodewarsKata({ payload: codewars, theme }),
  "lobsters-karma": (theme) => buildLobstersKarma({ payload: lobsters, theme }),
  "lobsters-stories": (theme) =>
    buildLobstersStories({ payload: lobsters, theme }),
  "crates-crate": (theme) => buildCrateCard({ payload: crates, theme }),
  "crates-downloads": (theme) =>
    buildCratesDownloads({ payload: crates, theme }),
  "reddit-karma": (theme) => buildRedditKarmaCard({ payload: reddit, theme }),
  "reddit-posts": (theme) => buildRedditPostsCard({ payload: reddit, theme }),
  "npm-downloads": (theme) => buildNpmDownloads({ payload: npm, theme }),
  "npm-package": (theme) => buildNpmPackage({ payload: npm, theme }),
  "pypi-downloads": (theme) => buildPypiDownloads({ payload: pypi, theme }),
  "pypi-project": (theme) => buildPypiProject({ payload: pypi, theme }),
  "bsky-profile": (theme) => buildBlueskyProfile({ payload: bluesky, theme }),
  "bsky-posts": (theme) => buildBlueskyPosts({ payload: bluesky, theme }),
  "devto-articles": (theme) => buildDevtoArticles({ payload: devto, theme }),
  "devto-reactions": (theme) => buildDevtoReactions({ payload: devto, theme }),
  "codeforces-rating": (theme) =>
    buildCodeforcesRating({ payload: codeforces, theme }),
  "codeforces-contests": (theme) =>
    buildCodeforcesContests({ payload: codeforces, theme }),
};

export async function catalogPackPreviewNode(
  widget: WidgetId,
  theme?: WidgetTheme,
): Promise<Node | undefined> {
  return builders[widget]?.(theme);
}
