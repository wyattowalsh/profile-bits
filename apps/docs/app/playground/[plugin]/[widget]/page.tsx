import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dynamicPlaygroundPack } from "@/src/preview/preview-registry";

export const dynamicParams = false;

type PlaygroundWidgetPageProps = {
  params: Promise<{ plugin: string; widget: string }>;
};

export function generateStaticParams({
  params,
}: {
  params: { plugin: string };
}) {
  const pack = dynamicPlaygroundPack(params.plugin);
  return pack?.widgets.map((widget) => ({ widget })) ?? [];
}

export async function generateMetadata({
  params,
}: PlaygroundWidgetPageProps): Promise<Metadata> {
  const { plugin, widget } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  return {
    title: pack?.widgets.some((id) => id === widget)
      ? `Playground · ${pack.id} · ${widget}`
      : "Playground",
  };
}

export default async function PlaygroundWidgetPage({
  params,
}: PlaygroundWidgetPageProps) {
  const { plugin, widget } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  if (!pack?.widgets.some((id) => id === widget)) {
    notFound();
  }

  return (
    <section
      data-slot="playground-pack-widget"
      data-plugin={pack.id}
      data-widget={widget}
    >
      <h2>{widget}</h2>
    </section>
  );
}
