import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dynamicPlaygroundPack } from "@/src/preview/preview-registry";

export const dynamicParams = false;

type WidgetPageProps = {
  params: Promise<{ plugin: string; widget: string }>;
};

export function generateStaticParams({
  params,
}: {
  params: { plugin: string };
}) {
  return (
    dynamicPlaygroundPack(params.plugin)?.widgets.map((widget) => ({
      widget,
    })) ?? []
  );
}

export async function generateMetadata({
  params,
}: WidgetPageProps): Promise<Metadata> {
  const { plugin, widget } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  return {
    title: pack?.widgets.some((id) => id === widget)
      ? `Generate · ${pack.id} · ${widget}`
      : "Generate",
  };
}

export default async function GenerateWidgetPage({ params }: WidgetPageProps) {
  const { plugin, widget } = await params;
  const pack = dynamicPlaygroundPack(plugin);
  if (!pack?.widgets.some((id) => id === widget)) notFound();
  return (
    <section
      data-slot="generate-widget"
      data-plugin={pack.id}
      data-widget={widget}
    >
      <h2>{widget}</h2>
    </section>
  );
}
