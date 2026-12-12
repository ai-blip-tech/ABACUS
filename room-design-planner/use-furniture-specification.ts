import {useEffect,useRef,useState} from 'react';
import {cabinetEuroCents,fetchCabinetEuroRate,type CabinetEuroRate} from './cabinet-currency';
import type {CabinetCatalog} from './modular-cabinets';
import {openCabinetProposal} from './cabinet-proposal-window';
import {useFurnitureLanguage} from './furniture-language';
import {catalogSpecificationScope,loadCabinetSpecification,removeCabinetSpecification,restoreCabinetSpecificationFinishes,saveCabinetSpecification,type CabinetSpecification} from './cabinet-specification';

export function useFurnitureSpecification(scope:string|undefined,rate:CabinetEuroRate|null,catalog:CabinetCatalog|undefined|null,onError:(message:string)=>void,proposalFactory?:'saloni'){
 const {language}=useFurnitureLanguage();
 const [items,setItems]=useState<CabinetSpecification[]|null>(null);
 const [operation,setOperation]=useState<'save'|'remove'|'print'|null>(null);
 const channel=useRef<BroadcastChannel|null>(null);
 const revision=useRef(0);
 useEffect(()=>{
  setItems(null);
  if(!scope)return;
  let active=true;
  const refresh=async()=>{
   const request=++revision.current;
   try{
    const updated=await loadCabinetSpecification(scope);
    if(active&&request===revision.current)setItems(updated);
   }catch{
    if(active&&request===revision.current)onError('Не удалось открыть избранное и спецификацию.');
   }
  };
  const updates=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel('room-design-cabinet-specification');
  channel.current=updates;
  if(updates)updates.onmessage=event=>{if(event.data===scope)void refresh();};
  void refresh();
  return()=>{active=false;updates?.close();channel.current=null;};
 },[scope,onError]);

 async function add(prepare:()=>Promise<CabinetSpecification>){
  if(!scope||!items||operation)return;
  setOperation('save');
  onError('');
  try{
   await saveCabinetSpecification(await prepare());
   channel.current?.postMessage(scope);
   const request=++revision.current;
   const updated=await loadCabinetSpecification(scope);
   if(request===revision.current)setItems(updated);
  }catch(cause){
   onError(cause instanceof Error?cause.message:'Не удалось сохранить товар в спецификации.');
  }finally{setOperation(null);}
 }
 async function remove(item:CabinetSpecification){
  if(operation)return;
  setOperation('remove');
  try{
   await removeCabinetSpecification(item.scope,item.fingerprint);
   channel.current?.postMessage(item.scope);
   const request=++revision.current;
   const updated=await loadCabinetSpecification(item.scope);
   if(request===revision.current)setItems(updated);
  }finally{setOperation(null);}
 }
 async function toggle(item:CabinetSpecification|undefined,prepare:()=>Promise<CabinetSpecification>){
  if(!item){await add(prepare);return;}
  onError('');
  try{await remove(item);}
  catch{onError('Не удалось удалить товар из избранного. Попробуйте ещё раз.');}
 }
 const savedProposalItems=items??[];
 async function print(){
  if(operation||!savedProposalItems.length)return;
  onError('');
  setOperation('print');
  try{
   await openCabinetProposal(language,async()=>{
    const legacy=savedProposalItems.some(item=>item.modules.some(module=>!module.finishes));
    const needsRate=!rate?.quote&&language==='ru'&&scope===catalogSpecificationScope
     &&document.documentElement.dataset.saloniBrand==='mega'
     &&savedProposalItems.some(item=>cabinetEuroCents(item.price,item.priceInCents)!==undefined);
    const [finishes,proposalRate]=await Promise.all([
     legacy?(catalog||import('./modular-cabinets').then(module=>module.cabinetCatalog()).catch(()=>null)):null,
     needsRate?fetchCabinetEuroRate().catch(()=>rate):rate,
    ]);
    return {items:finishes?savedProposalItems.map(item=>restoreCabinetSpecificationFinishes(item,finishes)):savedProposalItems,rate:proposalRate};
   },proposalFactory);
  }catch(cause){
   onError(cause instanceof Error?cause.message:'Не удалось открыть предпросмотр PowerPoint.');
  }finally{setOperation(null);}
 }
 return {items,operation,busy:operation!==null,toggle,remove,print,savedProposalCount:savedProposalItems.length};
}
