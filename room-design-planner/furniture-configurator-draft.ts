import {useLayoutEffect,useRef} from 'react';

export function readFurnitureDraft<T>(key:string):T|undefined {
 try {
  const value=localStorage.getItem(key);
  return value===null?undefined:JSON.parse(value)??undefined;
 } catch { return undefined; }
}

export function writeFurnitureDraft(key:string,value:unknown) {
 localStorage.setItem(key,JSON.stringify(value));
}

export function useFurnitureDraftAutosave<T>(draft:T,save:((draft:T)=>void)|undefined,onError:()=>void) {
 const previous=useRef(draft);
 useLayoutEffect(()=>{
  if(Object.is(previous.current,draft))return;
  previous.current=draft;
  try { save?.(draft); }
  catch { onError(); }
 },[draft,save,onError]);
}

export function rememberFurnitureModel(type:string,model:string) {
 const page=window.top??window;
 const url=new URL(page.location.href);
 url.searchParams.set('type',type);
 url.searchParams.set('model',model);
 page.history.replaceState(page.history.state,'',url);
}
