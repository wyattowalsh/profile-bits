import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  DYNAMIC_PLAYGROUND_PACKS,
  dynamicPlaygroundPack,
} from "@/src/preview/preview-registry";

export const dynamicParams = false;

type PackPageProps = { params: Promise<{ plugin: string }> };

export function generateStaticParams() {
  return DYNAMIC_PLAYGROUND_PACKS.map(({ id: plugin }) => ({ plugin }));
}

export async function generateMetadata({
  params,
}: PackPageProps): Promise<Metadata> {
  const pack = dynamicPlaygroundPack((await params).plugin);
  return { title: pack ? `Generate · ${pack.id}` : "Generate" };
}

export default async function GeneratePackPage({ params }: PackPageProps) {
  const pack = dynamicPlaygroundPack((await params).plugin);
  if (!pack) notFound();

  return (
    <section data-slot="generate-pack" data-plugin={pack.id}>
      <h2>{pack.id}</h2>
      <ul>
        {pack.widgets.map((widget) => (
          <li key={widget}>
            <a href={`/generate/${pack.id}/${widget}`}>{widget}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
