import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {readFurnitureLanguage,rememberFurnitureLanguage} from '../public/in-my-room/furniture-locale.mjs';
import {translateFurnitureText} from '../public/in-my-room/furniture-text.mjs';

export type FurnitureLanguage = ReturnType<typeof readFurnitureLanguage>;
type FurnitureLanguageValue = {
 language:FurnitureLanguage;
 setLanguage:(value:FurnitureLanguage)=>void;
 t:(text:string)=>string;
};

const FurnitureLanguageContext = createContext<FurnitureLanguageValue>({
 language:'ru',setLanguage:()=>{},t:text=>text,
});

export function FurnitureLanguageProvider({children,initialLanguage}:{children:ReactNode;initialLanguage?:FurnitureLanguage}){
 const [language,setLanguage]=useState<FurnitureLanguage>(()=>initialLanguage??readFurnitureLanguage(
  window.top?.location.search??location.search
 ));
 const changeLanguage=useCallback((next:FurnitureLanguage)=>{
  setLanguage(next);
  const page=window.top??window;
  const url=new URL(page.location.href);
  if(url.searchParams.has('lang')){
   url.searchParams.set('lang',next);
   page.history.replaceState(page.history.state,'',url);
  }
 },[]);
 const value=useMemo<FurnitureLanguageValue>(()=>({
  language,
  setLanguage:changeLanguage,
  t:(text:string)=>translateFurnitureText(text,language),
 }),[changeLanguage,language]);
 useEffect(()=>{
  rememberFurnitureLanguage(language);
  const previous=document.documentElement.lang;
  document.documentElement.lang=language;
  const frame=window.frameElement;
  const host=frame?.ownerDocument;
  const frameTitle=frame?.getAttribute('title');
  const hostTitle=host?.title;
  if(frame&&frameTitle)frame.setAttribute('title',translateFurnitureText(frameTitle,language));
  if(host&&hostTitle)host.title=translateFurnitureText(hostTitle,language);
  return()=>{
   document.documentElement.lang=previous;
   if(frame&&frameTitle)frame.setAttribute('title',frameTitle);
   if(host&&hostTitle)host.title=hostTitle;
  };
 },[language]);
 return <FurnitureLanguageContext.Provider value={value}>{children}</FurnitureLanguageContext.Provider>;
}

export function useFurnitureLanguage(){
 return useContext(FurnitureLanguageContext);
}
