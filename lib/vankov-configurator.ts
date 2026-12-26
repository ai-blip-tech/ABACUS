import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {vankovCloudSofaName, vankovFurnitureFactory} from './planning-plan/furniture-configurator-factories';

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
type VariantOffer = {
  article: string;
  prices: Tariff;
  estimated?: boolean;
  mechanismSurcharge?: number;
  supportSurcharges?: Tariff;
};
type Offer = {
  variants?: Record<string, VariantOffer>;
  modules?: Record<string, Tariff>;
};
type Catalog = {
  models: {id: string; name: string; fabricIds: string[]; variants: {id: string; article: string}[]}[];
  fabrics: Record<string, {priceGroups: string[]; samples: {id: string}[]}>;
  modules: Record<string, {code: string; geometry?: unknown}[]>;
};

// DAO is sold as Ario. BAND-B covers the two heights of Band.
const discontinuedModels = new Set(['case', 'flip', 'nirvana', 'dao', 'vankov-chair-band-b', 'vankov-chair-compact']);

export function vankovCategoryPrice(prices: Tariff | undefined, category: string | undefined) {
  if (!prices || !category) return undefined;
  const key = category === '10+2%' ? '10' : category;
  const amount = Object.hasOwn(prices, key) ? prices[key] : undefined;
  return typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0
    ? amount * (category === '10+2%' ? 1.02 : 1)
    : undefined;
}

export async function readVankovInventory() {
  try {
    const [source, rates] = await Promise.all([
      readFile(join(vankovAssetDirectory(), 'catalog.json'), 'utf8'),
      readFile(join(vankovAssetDirectory(), 'prices.json'), 'utf8'),
    ]);
    const catalog: Catalog = JSON.parse(source);
    const offers: Record<string, Offer> = JSON.parse(rates);
    const visibleModules: Catalog['modules'] = {};

    catalog.models = catalog.models.flatMap(model => {
      if (discontinuedModels.has(model.id)) return [];
      const offer = offers[model.id];
      if (!offer) return [];
      const groups = model.fabricIds.flatMap(id => {
        const fabric = catalog.fabrics[id];
        return fabric?.samples.length && fabric.priceGroups.length === 1 ? fabric.priceGroups : [];
      });
      const priced = (prices?: Tariff) => groups.some(group => vankovCategoryPrice(prices, group) !== undefined);
      const variants = model.variants.filter(variant => {
        const row = offer.variants?.[variant.id];
        return row?.article === variant.article && priced(row.prices);
      });
      const modules = (catalog.modules[model.id] ?? []).filter(module =>
        module.geometry && priced(offer.modules?.[module.code]));
      if (modules.length) visibleModules[model.id] = modules;
      const name = model.id === 'cloud' ? vankovCloudSofaName : model.name;
      return variants.length || modules.length ? [{...model, name, variants}] : [];
    });
    catalog.modules = visibleModules;
    if (catalog.models.length) return {catalog, offers};
  } catch {
    return undefined;
  }
}

export async function readVankovCatalog(): Promise<string | undefined> {
  const inventory = await readVankovInventory();
  if (inventory) return JSON.stringify(inventory.catalog);
}
