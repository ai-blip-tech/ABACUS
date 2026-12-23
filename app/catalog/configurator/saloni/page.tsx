import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {caliaConfiguratorEnabled, isNorrConfiguratorHost} from '@/lib/calia-configurator';
import {saloniConfiguratorEnabled} from '@/lib/saloni-configurator';

export async function generateMetadata(): Promise<Metadata> {
  const name = isNorrConfiguratorHost((await headers()).get('host')) ? 'MEGA' : 'Saloni';
  return publicPageMetadata({
    path: "/catalog/configurator/saloni",
    title: "Конфигуратор мебели " + name + " | Room Design",
    description: "Соберите диван " + name + " из модулей, подберите ткань и посмотрите конфигурацию в 3D.",
    image: "/images/room-design/magazine/modules.webp",
    robots: noIndex,
  });
}

export default async function SaloniConfiguratorPage({searchParams}: {
  searchParams: Promise<{type?: string; model?: string}>;
}) {
  const host = (await headers()).get('host');
  if (!saloniConfiguratorEnabled()) notFound();

  const {type, model} = await searchParams;
  const query = new URLSearchParams({saloni: '1',
    type: type === 'armchair' || type === 'chair' || type === 'bed' || type === 'nightstand' || type === 'bedroom'
      || type === 'dining_table' || type === 'coffee_table' || type === 'pouf' || type === 'console' || type === 'shelving' ? type : 'sofa'});
  if (model && /^[a-z0-9-]+$/.test(model)) query.set('model', model);
  if (caliaConfiguratorEnabled(host)) query.set('calia', '1');
  const norr = isNorrConfiguratorHost(host);
  const view = norr ? '/room-design-planner/saloni' : '/room-design-planner/view';
  return <iframe data-site-language-in-frame="true" src={`${view}?${query}`} title={`Конфигуратор мебели ${norr ? 'MEGA' : 'Saloni'}`}
    suppressHydrationWarning style={{display: 'block', width: '100%', height: '100dvh', border: 0}} />;
}
