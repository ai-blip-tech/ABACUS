import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {vankovFurnitureFactory} from './planning-plan/furniture-configurator-factories';

export function vankovProductType(value: string | null | undefined) {
  return vankovFurnitureFactory.productTypes.find(item => item.value === value)?.value ?? 'sofa';
}

export function vankovConfiguratorEnabled(host: string | null) {
  const name = host?.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return name === 'configurator.norrmobler.ru' && process.env.ROOM_DESIGN_VANKOV_CONFIGURATOR_ENABLED === '1';
}

export const vankovAssetDirectory = () => process.env.ROOM_DESIGN_VANKOV_DATA_DIR
  ?? join(process.cwd(), 'data', 'vankov-configurator');

type Tariff = Record<string, number>;
type Offer = {
  variants?: Record<string, {article: string; prices: Tariff}>;
};
type Catalog = {
  models: {type: string; id: string; fabricIds: string[]; variants: {id: string; article: string}[]}[];
  fabrics: Record<string, {priceGroups: string[]; samples: unknown[]}>;
};

export async function readVankovCatalog(): Promise<string | undefined> {
  try {
    const [source, rates] = await Promise.all([
      readFile(join(vankovAssetDirectory(), 'catalog.json'), 'utf8'),
      readFile(join(vankovAssetDirectory(), 'prices.json'), 'utf8').catch(() => '{}'),
    ]);
    const catalog: Catalog = JSON.parse(source);
    const offers: Record<string, Offer> = JSON.parse(rates);
    // Filter only the public copy. A later price import restores the corresponding options.
    catalog.models = catalog.models.filter(model => {
      // Sofas, their modular layouts and armchairs remain available for individual quotes.
      if (model.type !== 'bed' && model.type !== 'pouf') return true;
      const offer = offers[model.id];
      const groups = model.fabricIds.flatMap(id => {
        const fabric = catalog.fabrics[id];
        return fabric?.samples.length && fabric.priceGroups.length === 1
          ? fabric.priceGroups.map(group => group === '10+2%' ? '10' : group) : [];
      });
      const priced = (prices?: Tariff) => groups.some(group =>
        prices && Number.isSafeInteger(prices[group]) && prices[group] > 0);
      model.variants = model.variants.filter(variant => {
        const row = offer?.variants?.[variant.id];
        return row?.article === variant.article && priced(row?.prices);
      });
      return model.variants.length > 0;
    });
    if (catalog.models.length) return JSON.stringify(catalog);
  } catch {
    return undefined;
  }
}
