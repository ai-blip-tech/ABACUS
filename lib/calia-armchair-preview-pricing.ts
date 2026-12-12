import 'server-only';

import {caliaConfiguratorPrices} from './calia-configurator-prices';
import {caliaArmchair} from './calia-armchairs';
import {getCabinetEuroRate} from './cabinet-euro-rate';
import {caliaItaliaRetailQuote,loadCaliaItaliaSelection} from './calia-italia-source';

export async function caliaArmchairPreviewPrice(model:string,query:URLSearchParams){
  const option=caliaArmchair(model)?.options.find(candidate=>candidate.id===query.get('configuration'));
  const category=query.get('category')?.toUpperCase()??'';
  const variant=option?.categories[category];
  if(!option||!variant)return {price:null,priceInCents:null};
  const [rows,rate]=await Promise.all([
    caliaConfiguratorPrices('armchairs'),
    getCabinetEuroRate(),
  ]);
  const retail={...caliaItaliaRetailQuote(rows?.[option.article]?.[category],rate.quote?.rublesPerEuro),rate};
  if(retail.priceInCents!==null)return retail;
  const selection=await loadCaliaItaliaSelection(model,variant);
  if(!selection)return retail;
  if(selection.product.price>0||selection.priceInCents!==null){
    return {price:selection.product.price||null,priceInCents:selection.priceInCents,rate:selection.rate};
  }
  return {price:await publishedCaliaRetailPrice(selection,variant),priceInCents:null,rate:selection.rate};
}

export async function publishedCaliaRetailPrice(selection:NonNullable<Awaited<ReturnType<typeof loadCaliaItaliaSelection>>>,variant:string){
  const url=new URL('https://roomdesign.com.ru/api/catalog');
  url.search=new URLSearchParams({scope:'furniture',type:'all',ids:selection.product.id,variant}).toString();
  const response=await fetch(url,{signal:AbortSignal.timeout(5000),next:{revalidate:300}});
  if(!response.ok)throw Error('Публичный каталог недоступен');
  const {products}=await response.json();
  if(!Array.isArray(products))throw Error('Не удалось прочитать цену из каталога');
  const product=products[0];
  if(product?.id===selection.product.id&&product.article===selection.variant.article
    &&product.material===selection.variant.finish&&Number.isSafeInteger(product.price)&&product.price>0)return product.price;
  return null;
}
