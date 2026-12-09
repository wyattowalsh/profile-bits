# Profile card gallery

Use linked project, writing, and activity cards to give a profile README context without making the reader search for the underlying information. The docs showcase at `/generate/showcase` renders all four examples from committed fixtures and offers links to configure each card.

## Featured project

<a href="https://github.com/octocat/Hello-World"><picture><source media="(prefers-color-scheme: light)" srcset="../.github/assets/github-repo-light.png"><img src="../.github/assets/github-repo.png" alt="Repository metrics for octocat/Hello-World" width="480"></picture></a>

- [octocat/Hello-World](https://github.com/octocat/Hello-World) is the project shown in this example. Its repository page provides the full description and current metrics.
- Configure `github.widgets.repo` with an explicit `owner/name`. Select the metrics that help readers evaluate the project.

## Writing

Use `rss.widgets.latest` to feature one article with its title, date, source, and available feed summary. Keep a native link beside the image, such as [read the latest Node.js post](https://nodejs.org/en/blog), so readers can open the complete article from the README.

## Activity

<picture><source media="(prefers-color-scheme: light)" srcset="../.github/assets/wakatime-coding-light.png"><img src="../.github/assets/wakatime-coding.png" alt="Sample coding activity grouped by language over the last seven days" width="480"></picture>

Use `github.widgets.contributions` for a contribution calendar or `wakatime.widgets.coding` for a dated coding breakdown. Add a short summary in plain text alongside a dense chart. Match the text to the same scope and period as the image.

[Back to Profile Bits](../README.md)
