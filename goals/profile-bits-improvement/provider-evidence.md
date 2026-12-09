# Provider qualification evidence

The [registered catalog](../../packages/core/src/types.ts#L58) defines which packs the Action and CLI accept. The examples below describe local library providers. Each has a catalog definition, integration client, and plugin module. The strict consumer parser rejects the library-only keys. The [library example guide](../../examples/packs/README.md) explains how these examples relate to the registered workflow examples.

## Transport verified with local fixtures

| Surface | Evidence |
| --- | --- |
| GitHub | Authenticated language continuation with one cursor per repository, request serialization, bounded bytes and retries, and explicit public pinned projections. Fixtures cover independent cursors, lost public visibility, and provider retry headers. [GitHub integration](../../packages/integrations/src/github/graphql.ts) |
| Registered Chess.com, Lichess, LeetCode and Steam | Body streaming stops at the byte cap, deadlines cover the response reader, and fixed API origins reject redirects. Fixtures cover cancellation of oversized chunked bodies. LeetCode's HTML fallback keeps its own request budget. [Fixed-provider regression](../../packages/integrations/src/provider-limits.test.ts) |
| Registered Bluesky, DEV and Hacker News | Existing request deadlines also govern body streaming. Fixtures verify cancellation during oversized chunked responses. Hacker News shares a 15-second budget across the profile request and up to 20 story requests, with 10 seconds per request. When the shared budget expires, it returns stories already collected or reports a widget failure if none completed. [Bluesky](../../packages/integrations/src/bluesky/client.test.ts) · [DEV](../../packages/integrations/src/devto/client.test.ts) · [Hacker News](../../packages/integrations/src/hackernews/client.test.ts) |
| Library-only GitLab, Lemmy and Mastodon | Default requests connect through validated public DNS answers while preserving each provider's redirect and authentication policy. Injected DNS and transport tests verify address binding and cancellation. [Transport tests](../../packages/integrations/src/validated-https.test.ts) |
| Library-only Stack Exchange and YouTube | Streaming cap and cancellation run before JSON parsing, with provider status mapping and send-time query-key handling retained. [Stack Exchange](../../packages/integrations/src/stackexchange/client.test.ts) · [YouTube](../../packages/integrations/src/youtube/client.test.ts) |

Credentialed live behavior, account access tiers, current provider terms, and redistribution rights are unverified here. The examples remain library-only pending qualification of those prerequisites and a separate registry decision.

## Library-only YAML index

- [AniList](../../examples/packs/anilist.yml), [AtCoder](../../examples/packs/atcoder.yml), [Bitbucket](../../examples/packs/bitbucket.yml), [Codeberg](../../examples/packs/codeberg.yml), [CRAN](../../examples/packs/cran.yml), [CTFtime](../../examples/packs/ctftime.yml)
- [DBLP](../../examples/packs/dblp.yml), [Discogs](../../examples/packs/discogs.yml), [Docker Hub](../../examples/packs/dockerhub.yml), [Exercism](../../examples/packs/exercism.yml), [GitLab](../../examples/packs/gitlab.yml), [Hashnode](../../examples/packs/hashnode.yml)
- [Hex](../../examples/packs/hexpm.yml), [Hugging Face](../../examples/packs/huggingface.yml), [Kitsu](../../examples/packs/kitsu.yml), [Last.fm](../../examples/packs/lastfm.yml), [Launchpad](../../examples/packs/launchpad.yml), [Lemmy](../../examples/packs/lemmy.yml)
- [ListenBrainz](../../examples/packs/listenbrainz.yml), [Mastodon](../../examples/packs/mastodon.yml), [Modrinth](../../examples/packs/modrinth.yml), [Monkeytype](../../examples/packs/monkeytype.yml), [MusicBrainz](../../examples/packs/musicbrainz.yml), [NuGet](../../examples/packs/nuget.yml)
- [OpenAlex](../../examples/packs/openalex.yml), [OpenDota](../../examples/packs/opendota.yml), [ORCID](../../examples/packs/orcid.yml), [OSF](../../examples/packs/osf.yml), [Packagist](../../examples/packs/packagist.yml), [pub.dev](../../examples/packs/pubdev.yml)
- [RubyGems](../../examples/packs/rubygems.yml), [ScoreSaber](../../examples/packs/scoresaber.yml), [Semantic Scholar](../../examples/packs/semanticscholar.yml), [SourceHut](../../examples/packs/sourcehut.yml), [Speedrun.com](../../examples/packs/speedrun.yml), [Stack Exchange](../../examples/packs/stackexchange.yml)
- [Strava](../../examples/packs/strava.yml), [YouTube](../../examples/packs/youtube.yml)
