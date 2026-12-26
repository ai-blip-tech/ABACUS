import {modularSofaMaximumModules} from '@/lib/calia-modular-sofas';
import {readVankovInventory, vankovCategoryPrice, vankovConfiguratorEnabled} from '@/lib/vankov-configurator';

type Line = {article: string; category?: string; fabric?: string};
function isLine(value: unknown): value is Line {
  return !!value && typeof value === 'object' && 'article' in value
    && typeof value.article === 'string' && /^[a-z0-9 .-]{1,40}$/i.test(value.article)
    && (!('fabric' in value) || typeof value.fabric === 'string' && /^[a-z0-9-]{1,100}$/.test(value.fabric))
    && (!('category' in value) || typeof value.category === 'string' && /^\d{1,2}(?:\+2%)?$/.test(value.category));
}

const absent = () => Response.json({priceInCents: null, priceRubles: null}, {headers: {'Cache-Control': 'no-store'}});

export async function POST(request: Request) {
  if (!vankovConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status: 404});
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('model' in body) || typeof body.model !== 'string'
    || !/^[a-z0-9-]{1,80}$/.test(body.model) || !('lines' in body) || !Array.isArray(body.lines)
    || !body.lines.length || body.lines.length > modularSofaMaximumModules || !body.lines.every(isLine)) {
    return new Response(null, {status: 400});
  }

  const inventory = await readVankovInventory();
  const visibleModel = inventory?.catalog.models.find(item => item.id === body.model);
  if (!inventory || !visibleModel) return absent();

  const {catalog, offers} = inventory;
  const allowedFabrics = new Map(visibleModel.fabricIds.flatMap(id => {
    const entry = catalog.fabrics[id];
    return entry?.priceGroups.length === 1 ? entry.samples.map(sample => [sample.id, entry.priceGroups[0]] as const) : [];
  }));
  const offer = offers[visibleModel.id];
  const visibleModules = new Set(catalog.modules[visibleModel.id]?.map(module => module.code));
  const variantId = 'variant' in body ? body.variant : undefined;
  const allowedVariant = typeof variantId === 'string' && visibleModel.variants.some(item => item.id === variantId);
  if (variantId !== undefined && !allowedVariant) return absent();
  const variant = allowedVariant ? offer.variants?.[variantId] : undefined;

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
      : visibleModules.has(article) ? offer.modules?.[article] : undefined;
    return vankovCategoryPrice(prices, category);
  });
  const category = 'defaultFabric' in body && typeof body.defaultFabric === 'string' ? allowedFabrics.get(body.defaultFabric) : undefined;
  const modulePricesRubles = Object.fromEntries([...visibleModules].flatMap(article => {
    const prices = offer.modules?.[article];
    const amount = vankovCategoryPrice(prices, category);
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
