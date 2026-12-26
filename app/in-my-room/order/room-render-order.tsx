'use client';

import {useEffect,useState} from 'react';
import {CabinetOrder} from '../../../room-design-planner/cabinet-order';
import {FurnitureLanguageProvider,type FurnitureLanguage} from '../../../room-design-planner/furniture-language';
import {translateFurnitureText} from '../../../public/in-my-room/furniture-text.mjs';
import {isRoomId,readRoomRecord} from '../../../public/in-my-room/project-store.mjs';
import {imageSourceToJpeg} from '../../../lib/client-image-download';

type RenderItem={name:string;size:{width:number;depth:number;height:number};description?:string};
type OrderRender={id:string;source:string;items:RenderItem[]};

export function RoomRenderOrder({room,transfer,render,language,layout}:{room?:string;transfer?:string;render?:string;layout?:boolean;language:FurnitureLanguage}) {
  const [entry,setEntry]=useState<{items:RenderItem[];photo:Blob}>();
  const [unavailable,setUnavailable]=useState(false);
  const back=isRoomId(room)&&isRoomId(transfer)?`/in-my-room/index.html?lang=${language}${layout ? "&mode=layout" : ""}#${room}/${transfer}`:'/catalog/configurator';
  const t=(text:string)=>translateFurnitureText(text,language);

  useEffect(()=>{
    let active=true;
    async function load(){
      if(!isRoomId(room)||!isRoomId(render))throw Error();
      const workspace=await readRoomRecord(`room:${room}`) as {history?:OrderRender[]}|undefined;
      const selected=workspace?.history?.find(item=>item.id===render);
      if(!selected?.items.length||!/^data:image\/(webp|jpeg|png);base64,/.test(selected.source))throw Error();
      const photo=await imageSourceToJpeg(selected.source);
      if(active)setEntry({items:selected.items,photo});
    }
    void load().catch(()=>{if(active)setUnavailable(true);});
    return()=>{active=false;};
  },[room,render]);

  if(!entry)return <main>
    <p role="status">{t(unavailable?'Рендер для заказа недоступен.':'Загружаем рендер…')}</p>
    <a href={back}>{t('Вернуться в In My Room')}</a>
  </main>;

  const first=entry.items[0];
  return <FurnitureLanguageProvider initialLanguage={language}><CabinetOrder
    photo={entry.photo}
    onClose={()=>location.assign(back)}
    product={{
      name:entry.items.length===1?first.name:'Мебель из In My Room',
      dimensions:entry.items.map(item=>[item.size.width,item.size.depth,item.size.height].filter(dimension=>Number.isFinite(dimension)&&dimension>0).join(' × ')+' мм').join(' / '),
      finish:entry.items.map(item=>item.description).filter(Boolean).join(' / '),
      construction:entry.items.map(item=>item.name).join(' + '),
      price:'Уточняется при заказе',
    }}
  /></FurnitureLanguageProvider>;
}
