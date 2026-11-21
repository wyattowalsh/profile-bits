import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  DYNAMIC_PLAYGROUND_PACKS,
  dynamicPlaygroundPack,
} from "@/src/preview/preview-registry";

export const dynamicParams = false;

type PlaygroundPackPageProps = {
  params: Promise<{ plugin: string }>;
};

export function generateStaticParams() {
  return DYNAMIC_PLAYGROUND_PACKS.map(({ id }) => ({ plugin: id }));
}

export async function generateMetadata({
  params,
}: PlaygroundPackPageProps): Promise<Metadata> {
  const { plugin } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  return { title: pack ? `Playground · ${pack.id}` : "Playground" };
}

export default async function PlaygroundPackPage({
  params,
}: PlaygroundPackPageProps) {
  const { plugin } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  if (!pack) {
    notFound();
  }

  return (
    <nav data-slot="playground-pack-widgets" aria-label={`${pack.id} widgets`}>
      <ul>
        {pack.widgets.map((widget) => (
          <li key={widget}>
            <a href={`/playground/${pack.id}/${widget}`}>{widget}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
