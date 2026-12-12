import 'server-only';

import {caliaConfiguratorPrices} from './calia-configurator-prices';
import {getCabinetEuroRate} from './cabinet-euro-rate';
import {caliaItaliaRetailQuote} from './calia-italia-source';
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
    return {price:null,priceInCents:null,modulePrices:{},modulePricesInCents:{}};
  }
  const [prices,rate]=await Promise.all([caliaConfiguratorPrices('factorySofas'),getCabinetEuroRate()]);
  const euroRate=rate.quote?.rublesPerEuro;
  if(!prices)throw Error(`Расчёт стоимости ${sofa.label} недоступен`);
  const priceFor=(code:string,finish:string)=>caliaItaliaRetailQuote(prices[modularSofaArticle(sofa,code)]?.[finish],euroRate);
  const modulePrices:Record<string,number>={};
  const modulePricesInCents:Record<string,number>={};
  for(const module of sofa.modules){
    const {price,priceInCents}=priceFor(module.code,category);
    if(price!==null)modulePrices[module.code]=price;
    if(priceInCents!==null)modulePricesInCents[module.code]=priceInCents;
  }
  const parts=selections.map(item=>priceFor(item.code,item.category));
  const total=(key:'price'|'priceInCents')=>parts.length&&parts.every(part=>part[key]!==null)
    ?parts.reduce((sum,part)=>sum+(part[key]??0),0):null;
  return {price:total('price'),priceInCents:total('priceInCents'),modulePrices,modulePricesInCents,rate};
}

export async function caliaFactorySofaPreviewPrice(model:string, query: URLSearchParams) {
  const option=caliaFactorySofa(model)?.options.find(candidate=>candidate.id===query.get('configuration'));
  const category=query.get('category')?.toUpperCase()??'';
  if(!option?.categories[category])return {price:null,priceInCents:null};
  const [prices,rate]=await Promise.all([caliaConfiguratorPrices('factorySofas'),getCabinetEuroRate()]);
  return {...caliaItaliaRetailQuote(prices?.[option.article]?.[category],rate.quote?.rublesPerEuro),rate};
}

export async function caliaSofaPreviewPrice(model: CaliaSofaModel, query: URLSearchParams) {
  const config = caliaSofaConfigurations[model].find(option=>option.id===query.get('configuration'));
  const category = query.get('category')?.toUpperCase();
  const removable = query.get('cover')==='removable';
  const mirrored = query.get('side')==='mirror';
  if (!config || !category || !/^(T[A-F]|\d{2})$/.test(category) ||
      (removable && (model!=='elisir' || !category.startsWith('T'))) ||
      (mirrored && !config.mirroredModules)) return {price:null,priceInCents:null};

  const [prices, rate] = await Promise.all([
    caliaConfiguratorPrices('sofas'),
    getCabinetEuroRate(),
  ]);
  if (!prices) return {price:null,priceInCents:null};

  let netListCents = 0;
  for (const article of caliaSofaArticle(model,config,removable,mirrored)) {
    const cents = prices[article]?.[category];
    if (typeof cents!=='number' || !Number.isSafeInteger(cents) || cents<=0) return {price:null,priceInCents:null};
    netListCents += cents;
  }
  return {...caliaItaliaRetailQuote(netListCents,rate.quote?.rublesPerEuro),rate};
}
