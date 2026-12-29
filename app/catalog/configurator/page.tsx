import ConfiguratorLink from "../configurator-link";
import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import { SiteAccountControl } from "@/app/site-account";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { caliaConfiguratorHref, caliaConfiguratorEnabled, isNorrConfiguratorHost } from "@/lib/calia-configurator";
import { readVankovCatalog, vankovConfiguratorEnabled } from '@/lib/vankov-configurator';
import { saloniConfiguratorEnabled } from "@/lib/saloni-configurator";
import {giovannettiConfiguratorEnabled} from '@/lib/giovannetti-configurator';
import { giovannettiFurnitureFactory, furnitureConfiguratorFactories, saloniFurnitureFactory, vankovFurnitureFactory } from "@/lib/planning-plan/furniture-configurator-factories";

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/configurator",
  title: "Конфигураторы мебели по фабрикам | Room Design",
  description: "Откройте конфигуратор фабрики, чтобы собрать модель, подобрать размеры и отделку и посмотреть свой вариант в 3D.",
  image: "/images/room-design/magazine/modules.webp",
  robots: noIndex,
});

export default async function FurnitureConfigurators() {
  const host = (await headers()).get('host');
  const caliaAvailable = caliaConfiguratorEnabled(host);
  return <main className="public-catalog-shell">
    <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><SiteAccountControl /></nav></header>
    <section className="public-product-breadcrumb" aria-labelledby="configurators-title">
      <h1 id="configurators-title">Конфигуратор мебели</h1>
      <ul>
        {vankovConfiguratorEnabled(host) && await readVankovCatalog() && <li><Link href={vankovFurnitureFactory.href}>{vankovFurnitureFactory.label}</Link></li>}
        {caliaAvailable && <li><Link href={caliaConfiguratorHref}>Calia Italia</Link></li>}
        {giovannettiConfiguratorEnabled(host) && <li><Link href={giovannettiFurnitureFactory.href}>Giovannetti</Link></li>}
        {saloniConfiguratorEnabled() && <li><Link href={saloniFurnitureFactory.href}>{isNorrConfiguratorHost(host) ? 'MEGA' : 'Saloni'}</Link></li>}
        {furnitureConfiguratorFactories.map(factory => <li key={factory.value}><Link href={factory.href}>{factory.label}</Link></li>)}
      </ul>
      {!isNorrConfiguratorHost(host) && <ConfiguratorLink />}
    </section>
  </main>;
}
