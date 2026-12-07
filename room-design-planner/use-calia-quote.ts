import {useEffect,useState} from 'react';
import type {FurnitureQuote} from './cabinet-price-footer';

type Result={request:string;price:number|null;modulePrices?:Record<string,number>}|{request:string;failed:true};

export function useCaliaQuote(path:string,reason:string){
 const [result,setResult]=useState<Result>();
 const [attempt,setAttempt]=useState(0);
 const request=`${path}:${attempt}`;
 const current=path&&result?.request===request?result:undefined;
 const pending=!!path&&!current;
 const failed=!!current&&'failed' in current;
 const price=current&&'price' in current?current.price:null;

 useEffect(()=>{
  if(!path)return;
  const controller=new AbortController();
  fetch(`/api/calia-configurator/selection/${path}`,{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error('Цена недоступна.');
   const data=await response.json();
   if(!controller.signal.aborted)setResult({
    request,price:Number.isSafeInteger(data.price)&&data.price>0?data.price:null,modulePrices:data.modulePrices,
   });
  }).catch(()=>{
   if(!controller.signal.aborted)setResult({request,failed:true});
  });
  return()=>controller.abort();
 },[path,request]);

 const display:FurnitureQuote=pending?{pending:true}:failed?{retry:()=>setAttempt(value=>value+1)}:
  price?{priceRubles:price}:{reason};
 return {display,pending,failed,modulePrices:current&&'modulePrices' in current?current.modulePrices:undefined,priceLabel:price?`${price.toLocaleString('ru-RU')} ₽`:'Цена по запросу'};
}
