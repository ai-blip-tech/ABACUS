import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import type { Metadata } from "next";
import { caliaItaliaPublished } from "@/lib/calia-italia";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { caliaConfiguratorEnabled } from "@/lib/calia-configurator";

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/configurator/calia-italia",
  title: "Конфигуратор мебели Calia Italia | Room Design",
  description: "Соберите диван Calia Italia из модулей или выберите кресло. Подберите обивку и посмотрите выбранную комплектацию в 3D.",
  image: "/images/room-design/magazine/modules.webp",
  robots: caliaItaliaPublished() ? undefined : noIndex,
});

type SearchParams = { type?: string; model?: string };

export default async function CaliaConfiguratorPage({searchParams}: {searchParams: Promise<SearchParams>}) {
  if (!caliaConfiguratorEnabled((await headers()).get('host'))) notFound();
  const {type, model} = await searchParams;
  const query = new URLSearchParams({calia:'1',type:type==='armchair'?'armchair':'sofa'});
  if (model) query.set('model',model);
  return <iframe data-site-language-in-frame="true" src={`/room-design-planner/view?${query}`}
    title="Конфигуратор мебели Calia Italia"
    suppressHydrationWarning
    style={{display:'block',width:'100%',height:'100dvh',border:0}} />;
}
