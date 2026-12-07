import 'server-only';

import {caliaArmchair} from './calia-armchairs';
import {caliaConfiguratorPrices} from './calia-configurator-prices';
import {getCabinetEuroRate} from './cabinet-euro-rate';
import {caliaItaliaListPriceMultiplier,loadCaliaItaliaSelection} from './calia-italia-source';
import {rublesWithCurrencyMarkup} from './catalog-currency';

export async function caliaArmchairPreviewPrice(model:string,query:URLSearchParams){
  const option=caliaArmchair(model)?.options.find(candidate=>candidate.id===query.get('configuration'));
  const category=query.get('category')?.toUpperCase()??'';
  const variant=option?.categories[category];
  if(!option||!variant)return null;
  const [rows,{quote}]=await Promise.all([
    caliaConfiguratorPrices('armchairs'),
    getCabinetEuroRate(),
  ]);
  const cents=rows?.[option.article]?.[category];
  const listPrice=typeof cents==='number'&&Number.isSafeInteger(cents)&&cents>0?cents:null;
  if(listPrice&&quote?.rublesPerEuro){
    return rublesWithCurrencyMarkup(listPrice,quote.rublesPerEuro,caliaItaliaListPriceMultiplier);
  }
  const selection=await loadCaliaItaliaSelection(model,variant);
  if(!selection)return null;
  if(selection.product.price>0)return selection.product.price;
  const retailPrice=await publishedCaliaRetailPrice(selection,variant);
  if(retailPrice===null&&listPrice)throw Error('Курс евро недоступен');
  return retailPrice;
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
