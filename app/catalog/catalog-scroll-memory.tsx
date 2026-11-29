"use client";
import {useEffect} from "react";

export default function CatalogScrollMemory({listUrl}:{listUrl:string}){
 useEffect(()=>{
  const key="roomdesign:catalog-scroll:"+listUrl;
  const value=Number(sessionStorage.getItem(key)||0);
  if(value>0&&!location.hash)requestAnimationFrame(()=>scrollTo({top:value,behavior:"instant"}));
  const remember=()=>sessionStorage.setItem(key,String(scrollY));
  const rememberBeforeProduct=(event:MouseEvent)=>{
   const link=event.target instanceof Element&&event.target.closest<HTMLAnchorElement>('a[href^="/catalog/products/"]');
   if(link&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)remember();
  };
  addEventListener("pagehide",remember);
  document.addEventListener("click",rememberBeforeProduct,true);
  return()=>{
   removeEventListener("pagehide",remember);
   document.removeEventListener("click",rememberBeforeProduct,true);
  };
 },[listUrl]);
 return null;
}
