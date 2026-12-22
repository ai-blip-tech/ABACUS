import { SiteAccountControl } from "@/app/site-account";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { caliaConfiguratorHref, caliaConfiguratorEnabled, isNorrConfiguratorHost } from "@/lib/calia-configurator";
import { readVankovCatalog, vankovConfiguratorEnabled } from '@/lib/vankov-configurator';
import { saloniConfiguratorEnabled } from "@/lib/saloni-configurator";
import { furnitureConfiguratorFactories, saloniFurnitureFactory, vankovFurnitureFactory } from "@/lib/planning-plan/furniture-configurator-factories";

export const metadata: Metadata = { title: "Конфигуратор мебели | Room Design", robots: { index: false } };

export default async function FurnitureConfigurators() {
  const host = (await headers()).get('host');
  const caliaAvailable = caliaConfiguratorEnabled(host);
  return <main className="public-catalog-shell">
    <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><SiteAccountControl /></nav></header>
    <section className="public-product-breadcrumb" aria-labelledby="configurators-title">
      <h1 id="configurators-title">Конфигуратор мебели</h1>
      <ul>
        {vankovConfiguratorEnabled(host) && await readVankovCatalog() && <li><Link href={vankovFurnitureFactory.href}>VANKOV</Link></li>}
        {caliaAvailable && <li><Link href={caliaConfiguratorHref}>Calia Italia</Link></li>}
        {saloniConfiguratorEnabled() && <li><Link href={saloniFurnitureFactory.href}>{isNorrConfiguratorHost(host) ? 'MEGA' : 'Saloni'}</Link></li>}
        {furnitureConfiguratorFactories.map(factory => <li key={factory.value}><Link href={factory.href}>{factory.label}</Link></li>)}
      </ul>
    </section>
  </main>;
}
