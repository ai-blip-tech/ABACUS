import {useFurnitureLanguage} from './furniture-language';
import React,{useEffect,useId,useRef,useState} from 'react';
import {cabinetEuroCents,cabinetRubles,formatCabinetEuro,type CabinetEuroRate} from './cabinet-currency';
import {isCaliaSpecification,type CabinetSpecification} from './cabinet-specification';
import {restoreCaliaSpecificationEuroPrice} from './calia-specification-price';

function FavoritePhoto({photo}:{photo:Blob}){
 const [url,setUrl]=useState<string>();
 useEffect(()=>{
  const source=URL.createObjectURL(photo);
  setUrl(source);
  return()=>URL.revokeObjectURL(source);
 },[photo]);
 return <img src={url} alt="" loading="lazy"/>;
}

export function CabinetFavorites({items,rate,busy,onRemove,printCount,onPrint}:{
 items:CabinetSpecification[]|null;
 rate:CabinetEuroRate|null;
 busy:boolean;
 onRemove:(item:CabinetSpecification)=>Promise<void>;
 printCount:number;
 onPrint:()=>void;
}){
 const {t,language}=useFurnitureLanguage();
 const [open,setOpen]=useState(false);
 const [error,setError]=useState('');
 const [restoredPrices,setRestoredPrices]=useState<{items:CabinetSpecification[];prices:Map<string,number>}>();
 const panelId=useId();
 const root=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const list=useRef<HTMLUListElement>(null);
 const nextFocus=useRef<number|null>(null);

 useEffect(()=>{
  if(!open||language==='ru'||!items)return;
  let active=true;
  void Promise.all(items.map(restoreCaliaSpecificationEuroPrice)).then(resolved=>{
   if(active)setRestoredPrices({items,prices:new Map(resolved.flatMap(item=>item.priceInCents===undefined?[]:[[item.fingerprint,item.priceInCents]]))});
  });
  return()=>{active=false;};
 },[open,language,items]);

 useEffect(()=>{
  if(!open)return;
  const closeOutside=(event:PointerEvent)=>{
   if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);
  };
  document.addEventListener('pointerdown',closeOutside,true);
  return()=>document.removeEventListener('pointerdown',closeOutside,true);
 },[open]);

 useEffect(()=>{
  if(!open||nextFocus.current===null||!items)return;
  const index=Math.min(nextFocus.current,items.length-1);
  const nextButton=list.current?.querySelectorAll('button')[index];
  (nextButton||trigger.current)?.focus();
  nextFocus.current=null;
 },[items,open]);

 async function remove(item:CabinetSpecification,index:number){
  if(busy)return;
  setError('');
  nextFocus.current=index;
  try{
   await onRemove(item);
  }catch{
   nextFocus.current=null;
   setError('Не удалось удалить товар из избранного. Попробуйте ещё раз.');
  }
 }

 return <div className="rd-cabinet-favorites" ref={root}
  onKeyDown={event=>{
   if(event.key!=='Escape'||!open)return;
   event.preventDefault();
   event.stopPropagation();
   setOpen(false);
   trigger.current?.focus();
  }}>
  <button type="button" ref={trigger} className="rd-cabinet-favorites-trigger"
   disabled={!items} aria-expanded={open} aria-controls={open?panelId:undefined}
   onClick={()=>{
    nextFocus.current=null;
    setError('');
    setOpen(!open);
    trigger.current?.focus();
   }}>{t("Избранное")}</button>
  {open&&items&&<div id={panelId} className="rd-cabinet-favorites-panel" role="region" aria-label={t("Сохранённые товары")}>
   {error&&<p role="alert">{t(error)}</p>}
   {items.length>0?<ul ref={list}>
    {items.map((item,index)=>{
     const restored=restoredPrices?.items===items?restoredPrices.prices.get(item.fingerprint):undefined;
     const cents=cabinetEuroCents(item.price,item.priceInCents??restored);
     const rubles=language==='ru'&&!isCaliaSpecification(item)?cabinetRubles(cents,rate):undefined;
     const price=language==='ru'?rubles||item.price:cents===undefined?'Цена по запросу':formatCabinetEuro(cents,language);
     const article=item.table?.factoryCode||item.table?.article||item.table?.support?.article||item.modules.map(module=>module.article).join(' + ');
     return <li key={item.fingerprint}>
     <FavoritePhoto photo={item.photos.front}/>
     <div className="rd-cabinet-favorites-item">
      <strong>{t(item.name)}</strong>
      {article&&<span>{article}</span>}
      {price&&<b>{t(price)}</b>}
      {rubles&&<span>{t(item.price)}</span>}
     </div>
     <button type="button" className="rd-cabinet-favorites-remove" aria-disabled={busy}
      aria-label={`${t('Удалить из избранного')}: ${t(item.name)} ${index+1}`}
      onClick={()=>void remove(item,index)}>{t("Удалить")}</button>
    </li>})}
   </ul>:<p>{t("Нажмите на сердечко, чтобы добавить товар.")}</p>}
   {printCount>0&&<button type="button" className="rd-cabinet-favorites-print" disabled={busy} onClick={()=>{
    setOpen(false);
    trigger.current?.focus();
    onPrint();
   }}>{t('Печать избранного этой фабрики')}</button>}
  </div>}
 </div>;
}
