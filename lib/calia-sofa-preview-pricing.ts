import 'server-only';

import {caliaConfiguratorPrices} from './calia-configurator-prices';
import {getCabinetEuroRate} from './cabinet-euro-rate';
import {caliaItaliaListPriceMultiplier} from './calia-italia-source';
import {rublesWithCurrencyMarkup} from './catalog-currency';
import {caliaSofaArticle,caliaSofaConfigurations,type CaliaSofaModel} from './calia-sofa-configurations';
import {caliaFactorySofa} from './calia-factory-sofas';
import {modularSofaArticle,modularSofaMaximumModules,type ModularSofaDefinition} from './calia-modular-sofas';

export async function caliaModularSofaPreviewQuote(sofa:ModularSofaDefinition,query:URLSearchParams){
  const category=query.get('category')?.toUpperCase()??'';
  const raw=query.get('modules')??'';
  const selections=raw?raw.split(',').map(item=>{
    const [code,selectedCategory=category,...extra]=item.split(':');
    return {code,category:selectedCategory.toUpperCase(),valid:!extra.length};
  }):[];
  const allowed=(value:string)=>sofa.categories.includes(value);
  if(!allowed(category)||selections.length>modularSofaMaximumModules||
    selections.some(item=>!item.valid||!allowed(item.category)||
      !sofa.modules.some(module=>module.code===item.code&&module.assetYaw!==null))){
    return {price:null,modulePrices:{}};
  }
  const [prices,{quote}]=await Promise.all([caliaConfiguratorPrices('factorySofas'),getCabinetEuroRate()]);
  const euroRate=quote?.rublesPerEuro;
  if(!prices||!euroRate)throw Error(`Расчёт стоимости ${sofa.label} недоступен`);
  const priceFor=(code:string,finish:string)=>{
    const cents=prices[modularSofaArticle(sofa,code)]?.[finish];
    return typeof cents==='number'&&Number.isSafeInteger(cents)&&cents>0
      ?rublesWithCurrencyMarkup(cents,euroRate,caliaItaliaListPriceMultiplier):undefined;
  };
  const modulePrices:Record<string,number>={};
  for(const module of sofa.modules){
    const price=priceFor(module.code,category);
    if(price!==undefined)modulePrices[module.code]=price;
  }
  const parts=selections.map(item=>priceFor(item.code,item.category));
  return {price:parts.length&&parts.every(value=>value!==undefined)?parts.reduce((sum,value)=>sum+value,0):null,modulePrices};
}

export async function caliaFactorySofaPreviewPrice(model:string, query: URLSearchParams) {
  const option=caliaFactorySofa(model)?.options.find(candidate=>candidate.id===query.get('configuration'));
  const category=query.get('category')?.toUpperCase()??'';
  if(!option?.categories[category])return null;
  const [prices,{quote}]=await Promise.all([caliaConfiguratorPrices('factorySofas'),getCabinetEuroRate()]);
  const cents=prices?.[option.article]?.[category];
  if(typeof cents!=='number'||!Number.isSafeInteger(cents)||cents<=0)return null;
  if(!quote?.rublesPerEuro)throw Error('Курс евро недоступен');
  return rublesWithCurrencyMarkup(cents,quote.rublesPerEuro,caliaItaliaListPriceMultiplier);
}

export async function caliaSofaPreviewPrice(model: CaliaSofaModel, query: URLSearchParams) {
  const config = caliaSofaConfigurations[model].find(option=>option.id===query.get('configuration'));
  const category = query.get('category')?.toUpperCase();
  const removable = query.get('cover')==='removable';
  const mirrored = query.get('side')==='mirror';
  if (!config || !category || !/^(T[A-F]|\d{2})$/.test(category) ||
      (removable && (model!=='elisir' || !category.startsWith('T'))) ||
      (mirrored && !config.mirroredModules)) return null;

  const [prices, {quote}] = await Promise.all([
    caliaConfiguratorPrices('sofas'),
    getCabinetEuroRate(),
  ]);
  if (!prices || !quote?.rublesPerEuro) return null;

  let netListCents = 0;
  for (const article of caliaSofaArticle(model,config,removable,mirrored)) {
    const cents = prices[article]?.[category];
    if (typeof cents!=='number' || !Number.isSafeInteger(cents) || cents<=0) return null;
    netListCents += cents;
  }
  return rublesWithCurrencyMarkup(netListCents,quote.rublesPerEuro,caliaItaliaListPriceMultiplier);
}
