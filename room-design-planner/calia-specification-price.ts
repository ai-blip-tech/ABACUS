import {CALIA_VARIANTS} from '../public/calia-configurator/calia-assets.mjs';
import {caliaSofaConfigurations} from '../lib/calia-sofa-configurations';
import {cabinetEuroCents} from './cabinet-currency';
import {isCaliaSpecification,type CabinetSpecification} from './cabinet-specification';

function legacyQuotePath(item:CabinetSpecification){
 const categories=item.modules.map(module=>module.finishes?.find(finish=>finish.surface==='Обивка')?.material.split(' · ').at(-1));
 const category=categories[0];
 if(!category||categories.some(value=>!value||!/^(T[A-F]|\d{2})$/.test(value)))return;
 const fingerprint:unknown=JSON.parse(item.fingerprint);
 if(!Array.isArray(fingerprint))return;
 const [kind,modelOrShape,configuration]=fingerprint;
 if(typeof modelOrShape!=='string')return;
 if(kind==='calia'&&Object.hasOwn(CALIA_VARIANTS,modelOrShape)){
  const variant=CALIA_VARIANTS[modelOrShape as keyof typeof CALIA_VARIANTS];
  if(variant.product==='puella'){
   const article=item.modules[0].article.toLowerCase();
   return `puella?${new URLSearchParams({variant:`${article}-${category.toLowerCase()}`})}`;
  }
  const options=caliaSofaConfigurations[variant.product as keyof typeof caliaSofaConfigurations];
  const option=options.find(value=>value.shape===modelOrShape&&value.id===fingerprint[6])
   ??options.find(value=>value.shape===modelOrShape&&value.width===configuration);
  if(option)return `${variant.product}?${new URLSearchParams({configuration:option.id,category,
   cover:fingerprint[5]?'removable':'fixed',side:fingerprint[3]?'mirror':'original'})}`;
 }
 if(kind!=='calia-chair'&&kind!=='calia-factory-sofa')return;
 const model=encodeURIComponent(modelOrShape);
 if(typeof configuration==='string')return `${model}?${new URLSearchParams({configuration,category})}`;
 if(Array.isArray(configuration)&&configuration.length===categories.length&&configuration.every(module=>Array.isArray(module)&&typeof module[0]==='string')){
  const modules=configuration.map((module,index)=>`${module[0]}:${categories[index]}`).sort().join(',');
  return `${model}?${new URLSearchParams({modules,category})}`;
 }
}

export async function restoreCaliaSpecificationEuroPrice(item:CabinetSpecification){
 if(!isCaliaSpecification(item)||cabinetEuroCents(item.price,item.priceInCents)!==undefined||!/^\d+₽$/u.test(item.price.replace(/\s/gu,'')))return item;
 try{
  const path=legacyQuotePath(item);
  if(!path)return item;
  const response=await fetch(`/api/calia-configurator/selection/${path}`,{signal:AbortSignal.timeout(5000)});
  if(!response.ok)return item;
  const {priceInCents}=await response.json();
  if(Number.isSafeInteger(priceInCents)&&priceInCents>0)return {...item,priceInCents};
 }catch{
  // A ruble-only favorite remains available in the proposal even when its euro quote cannot be restored.
 }
 return item;
}
