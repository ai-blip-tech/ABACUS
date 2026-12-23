import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {readVankovCatalog, vankovConfiguratorEnabled, vankovProductType} from '@/lib/vankov-configurator';

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/configurator/vankov",
  title: "Конфигуратор мебели VANKOV | Room Design",
  description: "Подберите комплектацию и обивку мебели VANKOV в конфигураторе Room Design и посмотрите результат в 3D.",
  image: "/images/room-design/magazine/modules.webp",
  robots: noIndex,
});

export default async function VankovConfiguratorPage({searchParams}: {
  searchParams: Promise<{type?: string; model?: string}>;
}) {
  if (!vankovConfiguratorEnabled((await headers()).get('host')) || !await readVankovCatalog()) notFound();

  const {type, model} = await searchParams;
  const query = new URLSearchParams({type: vankovProductType(type)});
  if (model && /^[a-z0-9-]+$/.test(model)) query.set('model', model);
  return <iframe data-site-language-in-frame="true" src={`/room-design-planner/vankov?${query}`}
    title="Конфигуратор мебели VANKOV" suppressHydrationWarning
    style={{display: 'block', width: '100%', height: '100dvh', border: 0}} />;
}
