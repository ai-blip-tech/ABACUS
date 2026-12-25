import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {giovannettiAssetDirectory, giovannettiConfiguratorEnabled, readGiovannettiCatalog} from '@/lib/giovannetti-configurator';
import {getCabinetEuroRate} from '@/lib/cabinet-euro-rate';
import {naturedesignListPriceMultiplier,rublesWithCurrencyMarkup} from '@/lib/catalog-currency';

type Catalog = {
 models: {id:string; variants:{id:string; article:string}[]; legs:{id:string}[]; fabricIds:string[]}[];
 fabrics: Record<string,{priceGroups:string[]; samples:{id:string}[]}>;
 modules: Record<string, {code:string; geometry:{id:string}}[]>;
};
type Line = {article?: string; fabric?: string; category?: string};
export async function POST(request:Request) {
 if (!giovannettiConfiguratorEnabled(request.headers.get('host'))) return new Response(null,{status:404});
 const body = await request.json().catch(() => null);
 const reply = (priceRubles: number | null, extra = {}) =>
  Response.json({priceInCents:null,priceRubles,...extra},{headers:{'Cache-Control':'no-store'}});
 if (!Array.isArray(body?.lines) || !body.lines.length || body.lines.length > 100) return reply(null);
 const [catalog,tariffs] = await Promise.all([readGiovannettiCatalog(), readFile(join(giovannettiAssetDirectory(),'rates.json'),'utf8')]);
 const data:Catalog = JSON.parse(catalog);
 const model = data.models.find(m => m.id === body.model);
 if (!model || (model.legs.length && !model.legs.some(l => l.id === body.support))) return reply(null);
 const variants = model.variants;
 const modules = body.variant === undefined ? data.modules[model.id] : undefined;
 const variant = variants.find(v => v.id === body.variant);
 if (!modules && (!variant || body.lines.length !== 1)) return reply(null);
 const prices = JSON.parse(tariffs);
 const categories = new Map(model.fabricIds.flatMap(key => {
  const fabric = data.fabrics[key];
  return fabric.samples.map(s => [s.id,fabric.priceGroups[0]] as const);
 }));
 function amount(id:string, sample?:string, expected?:string) {
  const group = categories.get(sample ?? '');
  if (categories.size && (!group || group !== expected)) return 0;
  const column = group ? ['','','5','6','P1','MB','Eccellenza'].indexOf(group) : 1;
  const value = prices[id]?.[column];
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
 }
 const included = (id:string) => model.id === 'gio-bubba-sofa' &&
  (id === 'gio-bubba-sofa-13-4-arm-soft' || id === 'gio-bubba-sofa-13-4-arm-steel');
 let cents = 0;
 for (const line of body.lines as Line[]) {
  const id = modules ? modules.find(m => m.code === line?.article)?.geometry.id
   : variant?.article === line?.article ? variant?.id : undefined;
  if (!id) return reply(null);
  if (included(id)) continue;
  const value = amount(id,line.fabric,line.category);
  if (!value) return reply(null);
  cents += value;
 }
 const rate = await getCabinetEuroRate();
 const eur = rate.quote?.rublesPerEuro;
 if (!eur) return reply(null,{rate});
 const convert = (value:number) => rublesWithCurrencyMarkup(value,eur,naturedesignListPriceMultiplier);
 const modulePricesRubles = modules && Object.fromEntries(modules.flatMap(m => {
  if (included(m.geometry.id)) return [];
  const value = amount(m.geometry.id,body.defaultFabric,body.defaultCategory);
  return value ? [[m.code,convert(value)]] : [];
 }));
 return reply(convert(cents) || null,{rate,modulePricesRubles});
}
