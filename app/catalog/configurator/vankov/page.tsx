import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {readVankovCatalog, vankovConfiguratorEnabled, vankovProductType} from '@/lib/vankov-configurator';

export const metadata: Metadata = {
  title: 'Конфигуратор мебели VANKOV | Room Design',
  robots: {index: false},
};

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
