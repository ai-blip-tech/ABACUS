import {getCabinetEuroRate} from '@/lib/cabinet-euro-rate';
import {saloniConfiguratorEnabled} from '@/lib/saloni-configurator';
import diningCatalog from '@/room-design-planner/saloni-dining-tables.json';
import accentCatalog from '@/room-design-planner/saloni-accent-tables.json';
import consoleShelvingCatalog from '@/room-design-planner/saloni-console-shelving.json';
import poufCatalog from '@/room-design-planner/saloni-poufs.json';
import {readSaloniPrices} from '@/lib/saloni-price-data';
import {loadSaloniSelection, saloniFabricGroups} from '@/lib/saloni-source';
import {saloniLeatherModuleArticles, saloniTableFinishOptions, saloniWoodModuleFinishes} from '@/lib/saloni-module-finishes';
import {modularSofaMaximumModules} from '@/lib/calia-modular-sofas';
import {alfaBedQuoteArticles, alfaPanelLimit, saloniAlfaBedId} from '@/lib/saloni-alfa-bed';
import {atlantaBlackBedQuoteArticles, atlantaBedQuoteArticles, saloniAtlantaBedId, saloniAtlantaBlackBedId} from '@/lib/saloni-atlanta-bed';
import extraBedOffers from '@/lib/saloni-bed-offers.json';
import nightstandCatalog from '@/room-design-planner/saloni-nightstands.json';

const regularBedOffers = new Map(Object.entries(extraBedOffers).map(([id, offers]) => [id, new Map(Object.entries(offers))]));
const nightstandModels = new Map<string, readonly {id: string; article?: string; extraArticles?: string[]}[]>(
  nightstandCatalog.map(model => [model.id, model.variants]),
);

type Line = {article: string; category?: string};
type NightstandLine = {model: string; variant: string};

function isNightstandLine(value: unknown): value is NightstandLine {
  return Boolean(value && typeof value === 'object' && 'model' in value && typeof value.model === 'string'
    && value.model.length <= 80 && 'variant' in value && typeof value.variant === 'string' && value.variant.length <= 160);
}

function isLine(value: unknown): value is Line {
  if (!value || typeof value !== 'object' || !('article' in value)) return false;
  return typeof value.article === 'string' && /^\d{12}$/.test(value.article)
    && (!('category' in value) || typeof value.category === 'string' && value.category.length <= 24);
}

export async function POST(request: Request) {
  if (!saloniConfiguratorEnabled()) return new Response(null, {status: 404});

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object' || !('model' in payload) || !('lines' in payload)
    || typeof payload.model !== 'string' || !/^[a-z0-9-]{1,80}$/.test(payload.model)
    || !Array.isArray(payload.lines) || !payload.lines.length
    || payload.lines.length > (payload.model === saloniAlfaBedId ? alfaPanelLimit + 2 : modularSofaMaximumModules)
    || !payload.lines.every(isLine)) {
    return new Response(null, {status: 400});
  }

  const dining = [...diningCatalog.models, ...accentCatalog.models, ...consoleShelvingCatalog.consoles,
    ...consoleShelvingCatalog.shelving].find(item => item.id === payload.model);
  if (dining) {
    const article = payload.lines[0].article;
    if (payload.lines.length !== 1 || !dining.offers.some(offer => offer.sizes.some(size => 'article' in size && size.article === article))) {
      return new Response(null, {status: 400});
    }
    const factoryPrices = await readSaloniPrices('factory');
    const cents = factoryPrices?.[dining.id]?.find(item => item.article === article)?.cents;
    if (!cents) return Response.json({priceInCents: null});
    // The factory quotes both Ludo tables as one set. Each height is sold separately.
    const unitCents = dining.id === 'ludo-side-table' && article === '100000038114' ? cents / 2 : cents;
    return Response.json({priceInCents: Math.round(unitCents * .6 * 5.5), estimated: false, rate: await getCabinetEuroRate()});
  }

  const pouf = poufCatalog.find(item => item.id === payload.model);
  if (pouf) {
    const {article, category} = payload.lines[0];
    const variant = pouf.variants.find(item => item.article === article
      || ('leatherArticle' in item && item.leatherArticle === article)
      || ('poufPatchworkArticle' in item && item.poufPatchworkArticle === article));
    if (payload.lines.length !== 1 || !variant) return new Response(null, {status: 400});
    const leather = 'leatherArticle' in variant && variant.leatherArticle === article;
    const factoryPrices = await readSaloniPrices('factory');
    const cents = factoryPrices?.[variant.priceSource]?.find(item => item.article === article)?.cents;
    if (!cents) return Response.json({priceInCents: null});
    const fixedPrice = leather || ('flatUpholsteryPrice' in pouf && pouf.flatUpholsteryPrice === true);
    const fabric = fixedPrice ? undefined : saloniFabricGroups.find(([name]) => name === category);
    return Response.json({
      priceInCents: Math.round(cents * .6 * 5.5 * (1 + (fabric?.[1] ?? 0) / 100)),
      estimated: !fixedPrice && !fabric,
      rate: await getCabinetEuroRate(),
    });
  }

  const modulePrices = await readSaloniPrices('module');
  const modelPrices = modulePrices && Object.hasOwn(modulePrices, payload.model) ? modulePrices[payload.model] : undefined;
  if (nightstandModels.has(payload.model)) {
    const prices = payload.lines.map(({article}) => modelPrices?.[article]);
    if (prices.some(price => price === undefined)) return Response.json({priceInCents: null});
    const total = prices.reduce<number>((sum, price) => sum + (price ?? 0), 0);
    return Response.json({priceInCents: Math.round(total * .6 * 5.5), estimated: false, rate: await getCabinetEuroRate()});
  }

  const bedOffers = payload.model === saloniAlfaBedId ? alfaBedQuoteArticles
    : payload.model === saloniAtlantaBedId ? atlantaBedQuoteArticles
    : payload.model === saloniAtlantaBlackBedId ? atlantaBlackBedQuoteArticles : regularBedOffers.get(payload.model);
  if (bedOffers) {
    const bedside = 'nightstands' in payload ? payload.nightstands : [];
    if (!Array.isArray(bedside) || bedside.length > 2 || !bedside.every(isNightstandLine)) {
      return new Response(null, {status: 400});
    }
    let priceInCents = 0;
    let estimated = false;
    for (const {article, category} of payload.lines) {
      const fabricPriced = bedOffers.get(article);
      const cents = modelPrices?.[article];
      if (fabricPriced === undefined || !cents) return Response.json({priceInCents: null});
      const group = fabricPriced ? saloniFabricGroups.find(([name]) => name === category) : undefined;
      estimated ||= fabricPriced && !group;
      priceInCents += Math.round(cents * .6 * 5.5 * (1 + (group?.[1] ?? 0) / 100));
    }
    for (const {model, variant} of bedside) {
      const selected = nightstandModels.get(model)?.find(item => item.id === variant);
      if (!selected?.article) return Response.json({priceInCents: null});
      const offers = modulePrices?.[model];
      for (const article of [selected.article, ...(selected.extraArticles ?? [])]) {
        const cents = offers?.[article];
        if (cents === undefined) return Response.json({priceInCents: null});
        priceInCents += Math.round(cents * .6 * 5.5);
      }
    }
    return Response.json({priceInCents, estimated, rate: await getCabinetEuroRate()});
  }

  const tabletop = new Map(saloniTableFinishOptions(payload.model).filter(finish => !finish.priceOnRequest)
    .map(finish => [finish.baseArticle ?? finish.id, finish]));
  const fabricPriced = (article: string) => (!tabletop.has(article) || tabletop.get(article)?.upholstered === true)
    && !saloniWoodModuleFinishes.has(article) && !saloniLeatherModuleArticles.has(article);
  let priceInCents = 0;
  let estimated = false;
  let modulePricesInCents: Record<string, number> | undefined;
  if (modelPrices && payload.lines.every(line => Object.hasOwn(modelPrices, line.article))) {
    const currentCategory = 'defaultCategory' in payload ? payload.defaultCategory : undefined;
    const defaultMarkup = saloniFabricGroups.find(([name]) => name === currentCategory)?.[1] ?? 0;
    modulePricesInCents = Object.fromEntries(Object.entries(modelPrices)
      .map(([article, base]) => [article, Math.round(base * .6 * 5.5 * (1 + (fabricPriced(article) ? defaultMarkup : 0) / 100))]));
    for (const {article, category} of payload.lines) {
      const base = modelPrices[article];
      if (!Number.isSafeInteger(base) || base <= 0) return Response.json({priceInCents: null});
      const usesFabricMarkup = fabricPriced(article);
      const group = usesFabricMarkup ? saloniFabricGroups.find(([name]) => name === category) : undefined;
      estimated ||= usesFabricMarkup && !group;
      priceInCents += Math.round(base * .6 * 5.5 * (1 + (group?.[1] ?? 0) / 100));
    }
  } else {
    if (payload.lines.length !== 1) return Response.json({priceInCents: null});
    const [line] = payload.lines;
    const selection = await loadSaloniSelection(payload.model);
    const option = selection?.options.find(item => item.article === line.article
      && (!item.finish || item.finish === (line.category || 'Standard')));
    if (!option?.entry.cents) return Response.json({priceInCents: null});
    const usesFabricMarkup = option.entry.fabricPriced !== false;
    const group = usesFabricMarkup ? saloniFabricGroups.find(([name]) => name === (option.finish || line.category)) : undefined;
    estimated = usesFabricMarkup && (!line.category || !group);
    priceInCents = Math.round(option.entry.cents * .6 * 5.5 * (1 + (group?.[1] ?? 0) / 100));
  }

  return Response.json({priceInCents, estimated, modulePricesInCents, rate: await getCabinetEuroRate()});
}
