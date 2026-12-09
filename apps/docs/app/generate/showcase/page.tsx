import { formatDuration } from "@profile-bits/bits";
import {
  CODING_INCLUDE_DEFAULT,
  CODING_LIMIT_DEFAULT,
} from "@profile-bits/core";
import {
  selectCodingPayload,
  WakatimeStatsEnvelopeSchema,
} from "@profile-bits/integrations";
import { toCodingViewModel } from "@profile-bits/plugins";
import type { Metadata } from "next";
import {
  fixtureCalendar,
  fixtureRepository,
  galleryAsOf,
} from "@/src/preview/server/github-fixtures";
import { renderPreview } from "@/src/preview/server/render-preview";
import { loadRssPreviewItems } from "@/src/preview/server/rss-fixtures";
import type { WidgetPreviewRequest } from "@/src/preview/types";
import wakatimeWeek from "../../../../../packages/integrations/src/wakatime/fixtures/last_7_days.json";
import { contributionsViewModel } from "../../../../../packages/plugins/src/github/widgets/contributions/view-model";
import { latestViewModel } from "../../../../../packages/plugins/src/rss/widgets/latest/view-model";

export const metadata: Metadata = {
  title: "Profile card showcase",
  description:
    "Example project, article, and activity cards with accessible summaries.",
};

const article = latestViewModel(loadRssPreviewItems(), 1).items[0];
const calendar = contributionsViewModel(
  { calendar: fixtureCalendar },
  galleryAsOf,
);
const coding = toCodingViewModel(
  selectCodingPayload(
    WakatimeStatsEnvelopeSchema.parse(wakatimeWeek).data,
    CODING_INCLUDE_DEFAULT,
    CODING_LIMIT_DEFAULT,
  ),
  CODING_INCLUDE_DEFAULT,
  CODING_LIMIT_DEFAULT,
);
const codingRows = coding.slices.map(
  ({ key, rows }) =>
    `${key}: ${rows.map(({ name, totalSeconds }) => `${name} ${formatDuration(totalSeconds)}`).join(", ")}`,
);

const EXAMPLES = [
  {
    plugin: "github",
    widget: "repo",
    title: "Featured project",
    alternative: fixtureRepository
      ? `${fixtureRepository.fullName}. ${fixtureRepository.description} Stars: ${fixtureRepository.stargazersCount.toLocaleString("en-US")}. Forks: ${fixtureRepository.forksCount.toLocaleString("en-US")}. Open issues: ${fixtureRepository.openIssuesCount}.`
      : "Featured sample GitHub repository.",
    options: { repo: { avatar: false, include: ["stars", "forks", "issues"] } },
  },
  {
    plugin: "rss",
    widget: "latest",
    title: "Latest article",
    alternative: article
      ? [
          article.title,
          article.source,
          article.at?.slice(0, 10),
          article.summary,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Sample Atom article.",
    options: {},
  },
  {
    plugin: "github",
    widget: "contributions",
    title: "Contribution activity",
    alternative: `GitHub contribution activity as of ${galleryAsOf}. ${calendar.chips.map(({ label, value }) => `${label}: ${value}`).join(" · ")}.`,
    options: {},
  },
  {
    plugin: "wakatime",
    widget: "coding",
    title: "Coding activity",
    alternative: `${coding.windowLabel ?? "Sample WakaTime week"}. Total ${coding.totalText}. ${codingRows.join(". ")}.`,
    options: {},
  },
] as const satisfies readonly ({ title: string; alternative: string } & Pick<
  WidgetPreviewRequest,
  "plugin" | "widget" | "options"
>)[];

function cardData(file: { mime: string; bytesBase64: string }): string {
  return `data:${file.mime};base64,${file.bytesBase64}`;
}

export default async function ProfileShowcasePage() {
  const sections = await Promise.all(
    EXAMPLES.map(async (example) => {
      const preview = await renderPreview(
        {
          scope: "widget",
          plugin: example.plugin,
          widget: example.widget,
          options: example.options,
          format: "svg",
          theme: "light",
          output_pair: true,
          user: "octocat",
        },
        {
          fixturesOnly: true,
          includeLayout: false,
          now: () => new Date(`${galleryAsOf}T00:00:00.000Z`),
        },
      );
      return { ...example, files: preview.files };
    }),
  );

  return (
    <section
      data-slot="profile-card-showcase"
      aria-labelledby="profile-card-showcase-title"
    >
      <style href="profile-bits-card-showcase" precedence="default">{`
        [data-slot="profile-card-showcase"] { display: grid; gap: 1rem; min-width: 0; }
        [data-slot="profile-card-grid"] { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr)); gap: 1rem; }
        [data-slot="profile-card-grid"] article { min-width: 0; border: 1px solid var(--color-fd-border); border-radius: 0.75rem; padding: 1rem; display: grid; gap: 0.6rem; }
        [data-slot="profile-card-grid"] h3, [data-slot="profile-card-grid"] p { margin: 0; }
        [data-slot="profile-card-grid"] img { display: block; width: 100%; height: auto; border-radius: 0.375rem; }
        [data-slot="profile-card-grid"] a { width: fit-content; text-decoration: underline; }
      `}</style>
      <h2 id="profile-card-showcase-title">Profile card showcase</h2>
      <p>Explore projects, writing and activity with sample data.</p>
      <div data-slot="profile-card-grid">
        {sections.map(({ plugin, widget, title, alternative, files }) => {
          const light = files[0];
          const dark = files.find(({ id }) => id.endsWith("-dark"));
          return (
            <article key={widget}>
              <h3>{title}</h3>
              {light ? (
                <picture>
                  {dark ? (
                    <source
                      media="(prefers-color-scheme: dark)"
                      srcSet={cardData(dark)}
                    />
                  ) : null}
                  <img alt="" height={160} width={480} src={cardData(light)} />
                </picture>
              ) : null}
              <p>{alternative}</p>
              <a href={`/playground/${plugin}/${widget}`}>
                Configure {title.toLowerCase()}
              </a>
            </article>
          );
        })}
      </div>
      <a href="/generate/catalog">All widgets</a>
    </section>
  );
}
