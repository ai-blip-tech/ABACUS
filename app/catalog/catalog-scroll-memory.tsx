"use client";
import {useEffect} from "react";

export default function CatalogScrollMemory(){
 useEffect(()=>{
  const key="roomdesign:catalog-scroll:"+location.pathname+location.search;
  const value=Number(sessionStorage.getItem(key)||0);
  if(value>0)requestAnimationFrame(()=>scrollTo({top:value,behavior:"instant"}));
  const remember=()=>sessionStorage.setItem(key,String(scrollY));
  addEventListener("pagehide",remember);
  return()=>removeEventListener("pagehide",remember);
 },[]);
 return null;
}
