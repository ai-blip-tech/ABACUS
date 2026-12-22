import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {modularSofaMaximumModules} from '@/lib/calia-modular-sofas';
import {readVankovCatalog, vankovAssetDirectory, vankovConfiguratorEnabled} from '@/lib/vankov-configurator';

type Line = {article: string; category?: string; fabric?: string};
type Price = Record<string, number>;
type Variant = {article: string; prices: Price; estimated?: boolean; mechanismSurcharge?: number; supportSurcharges?: Price};
type Offers = {variants?: Record<string, Variant>; modules?: Record<string, Price>};
type Catalog = {
  models: {id: string; fabricIds: string[]}[];
  fabrics: Record<string, {priceGroups: string[]; samples: {id: string}[]}>;
};

function isLine(value: unknown): value is Line {
  return !!value && typeof value === 'object' && 'article' in value
    && typeof value.article === 'string' && /^[a-z0-9 .-]{1,40}$/i.test(value.article)
    && (!('fabric' in value) || typeof value.fabric === 'string' && /^[a-z0-9-]{1,100}$/.test(value.fabric))
    && (!('category' in value) || typeof value.category === 'string' && /^\d{1,2}(?:\+2%)?$/.test(value.category));
}

const absent = () => Response.json({priceInCents: null, priceRubles: null}, {headers: {'Cache-Control': 'no-store'}});

function categoryPrice(prices: Price | undefined, category: string | undefined) {
  if (!prices || !category) return undefined;
  const key = category === '10+2%' ? '10' : category;
  const amount = Object.hasOwn(prices, key) ? prices[key] : undefined;
  return typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0
    ? amount * (category === '10+2%' ? 1.02 : 1)
    : undefined;
}

export async function POST(request: Request) {
  if (!vankovConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status: 404});
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('model' in body) || typeof body.model !== 'string'
    || !/^[a-z0-9-]{1,80}$/.test(body.model) || !('lines' in body) || !Array.isArray(body.lines)
    || !body.lines.length || body.lines.length > modularSofaMaximumModules || !body.lines.every(isLine)) {
    return new Response(null, {status: 400});
  }

  const [offers, catalogText] = await Promise.all([
    readFile(join(vankovAssetDirectory(), 'prices.json'), 'utf8')
      .then(text => JSON.parse(text) as Record<string, Offers>).catch(() => undefined),
    readVankovCatalog(),
  ]);
  const catalog: Catalog | undefined = catalogText ? JSON.parse(catalogText) : undefined;
  const allowedFabrics = new Map(catalog?.models.find(item => item.id === body.model)?.fabricIds.flatMap(id => {
    const entry = catalog.fabrics[id];
    return entry?.priceGroups.length === 1 ? entry.samples.map(sample => [sample.id, entry.priceGroups[0]] as const) : [];
  }));
  const model = offers && Object.hasOwn(offers, body.model) ? offers[body.model] : undefined;
  const variant = 'variant' in body && typeof body.variant === 'string' && model?.variants
    && Object.hasOwn(model.variants, body.variant) ? model.variants[body.variant] : undefined;
  // Only quote optional finishes with a documented surcharge for this variant.
  const support = 'support' in body ? body.support : undefined;
  const supportSurcharges = variant?.supportSurcharges;
  const supportCharge = support === undefined || support === 'black' ? 0
    : typeof support === 'string' && supportSurcharges && Object.hasOwn(supportSurcharges, support)
      ? supportSurcharges[support] : undefined;
  if (supportCharge === undefined || !Number.isSafeInteger(supportCharge) || supportCharge < 0) return absent();

  const lines = body.lines as Line[];
  const selected = lines.map(({article, category, fabric}) => {
    if (!fabric || !category || allowedFabrics.get(fabric) !== category) return undefined;
    const prices = variant ? lines.length === 1 && variant.article === article ? variant.prices : undefined
      : model?.modules && Object.hasOwn(model.modules, article) ? model.modules[article] : undefined;
    return categoryPrice(prices, category);
  });
  const category = 'defaultFabric' in body && typeof body.defaultFabric === 'string' ? allowedFabrics.get(body.defaultFabric) : undefined;
  const modulePricesRubles = Object.fromEntries(Object.entries(model?.modules ?? {}).flatMap(([article, prices]) => {
    const amount = categoryPrice(prices, category);
    return amount === undefined ? [] : [[article, Math.round(amount * .5 * 3)]];
  }));
  const total = selected.some(amount => amount === undefined) ? undefined
    : selected.reduce<number>((sum, amount) => sum + (amount ?? 0), supportCharge + (variant?.mechanismSurcharge ?? 0));
  return Response.json({
    priceInCents: null,
    priceRubles: total === undefined ? null : Math.round(total * .5 * 3),
    estimated: total === undefined ? undefined : variant?.estimated,
    modulePricesRubles,
  }, {headers: {'Cache-Control': 'no-store'}});
}
