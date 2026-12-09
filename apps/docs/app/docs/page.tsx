import { FIRST_PARTY_PLUGIN_IDS } from "@profile-bits/core";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from "fumadocs-ui/page";
import type { Metadata } from "next";
import { PREVIEW_WIDGETS_BY_PLUGIN } from "@/src/preview/types";

const githubWidgets = PREVIEW_WIDGETS_BY_PLUGIN.github.join(", ");

export const metadata: Metadata = {
  title: "GitHub pack",
  description: `Configure the GitHub widgets ${githubWidgets}. Cards are 480×160.`,
};

export default function GitHubPackDocsPage() {
  return (
    <DocsPage toc={[]}>
      <DocsTitle>GitHub pack</DocsTitle>
      <DocsDescription>
        The GitHub pack includes {githubWidgets}. The catalog lists all{" "}
        {FIRST_PARTY_PLUGIN_IDS.length} first-party packs.
      </DocsDescription>
      <DocsBody>
        <p>
          Configure widgets in <code>.github/profile-bits.yml</code> and let the
          Action commit rendered files. <code>just render</code> is a local
          engine runner, not a public embed API. Embed with relative{" "}
          <code>![](./profile-bits/…)</code>. Gist is an optional{" "}
          <code>output_action</code>, not a CDN. Customize via yaml plus
          first-party <code>http</code> / <code>rss</code> / <code>chips</code>,
          not a user plugin loader. Widget cards are <strong>480×160</strong>.
          Docs chrome (Fumadocs + shadcn + Tailwind) is not the README widget
          runtime — widgets render through Takumi (<code>renderSvg</code> /{" "}
          <code>render</code> / <code>renderAnimation</code>), not as a
          docs-chrome React tree.
        </p>
        <p>
          Use <a href="/playground">/playground</a> to emit thin workflow YAML,{" "}
          <code>.github/profile-bits.yml</code>, and README markdown. The
          playground is layout preview only, not a public embed API.
        </p>
        <p>
          Yaml <code>theme</code> is a named catalog id or custom mix. The{" "}
          <a href="/generate">/generate</a> picker applies it. Action{" "}
          <code>theme</code> is named-id only. <code>POST /api/preview</code> is
          not an embed API.
        </p>
      </DocsBody>
    </DocsPage>
  );
}
