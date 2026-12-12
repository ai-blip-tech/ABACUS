import {useEffect,useState} from 'react';
import type {FurnitureQuote} from './cabinet-price-footer';
import {formatCabinetEuro,type CabinetEuroRate} from './cabinet-currency';
import {useFurnitureLanguage} from './furniture-language';

type Result={request:string;price:number|null;priceInCents?:number;rate?:CabinetEuroRate;modulePrices?:Record<string,number>;
 modulePricesInCents?:Record<string,number>}|{request:string;failed:true};

export function useCaliaQuote(path:string,reason:string){
 const {language}=useFurnitureLanguage();
 const [result,setResult]=useState<Result>();
 const [attempt,setAttempt]=useState(0);
 const request=`${path}:${attempt}`;
 const current=path&&result?.request===request?result:undefined;
 const pending=!!path&&!current;
 const failed=!!current&&'failed' in current;
 const quote=current&&'price' in current?current:undefined;
 const rubles=quote?.price;
 const priceInCents=quote?.priceInCents;

 useEffect(()=>{
  if(!path)return;
  const controller=new AbortController();
  fetch(`/api/calia-configurator/selection/${path}`,{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error('Цена недоступна.');
   const data=await response.json();
   if(!controller.signal.aborted)setResult({
    request,price:Number.isSafeInteger(data.price)&&data.price>0?data.price:null,
    priceInCents:Number.isSafeInteger(data.priceInCents)&&data.priceInCents>0?data.priceInCents:undefined,
    rate:data.rate,
    modulePrices:data.modulePrices,modulePricesInCents:data.modulePricesInCents,
   });
  }).catch(()=>{
   if(!controller.signal.aborted)setResult({request,failed:true});
  });
  return()=>controller.abort();
 },[path,request]);

 const display:FurnitureQuote=pending?{pending:true}:failed?{retry:()=>setAttempt(value=>value+1)}:
  rubles?{priceRubles:rubles,priceInCents}:priceInCents!==undefined?{priceInCents}:{reason};
 const rublePriceLabel=rubles?`${rubles.toLocaleString('ru-RU')} ₽`:'Цена по запросу';
 const priceLabel=language!=='ru'&&priceInCents!==undefined?formatCabinetEuro(priceInCents,language):rublePriceLabel;
 const modulePrices=language==='ru'?quote?.modulePrices:quote?.modulePricesInCents;
 return {display,pending,failed,priceInCents,rate:quote?.rate??null,modulePrices,priceLabel,rublePriceLabel};
}
