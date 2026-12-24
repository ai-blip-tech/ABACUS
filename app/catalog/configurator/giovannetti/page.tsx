import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {caliaConfiguratorEnabled} from '@/lib/calia-configurator';
import {readGiovannettiCatalog, giovannettiConfiguratorEnabled, giovannettiProductType} from '@/lib/giovannetti-configurator';

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/configurator/giovannetti",
  title: "Конфигуратор мебели Giovannetti | Room Design",
  description: "Подберите комплектацию и обивку мебели Giovannetti в конфигураторе Room Design и посмотрите результат в 3D.",
  image: "/images/room-design/magazine/modules.webp",
  robots: noIndex,
});

export default async function GiovannettiConfiguratorPage({searchParams}: {
  searchParams: Promise<{type?: string; model?: string}>;
}) {
  const host = (await headers()).get('host');
  if (!giovannettiConfiguratorEnabled(host) || !await readGiovannettiCatalog()) notFound();

  const {type, model} = await searchParams;
  const query = new URLSearchParams({type: giovannettiProductType(type)});
  if (model && /^[a-z0-9-]+$/.test(model)) query.set('model', model);
  if (caliaConfiguratorEnabled(host)) query.set('calia', '1');
  return <iframe data-site-language-in-frame="true" src={`/room-design-planner/giovannetti?${query}`}
    title="Конфигуратор мебели Giovannetti" suppressHydrationWarning
    style={{display: 'block', width: '100%', height: '100dvh', border: 0}} />;
}
