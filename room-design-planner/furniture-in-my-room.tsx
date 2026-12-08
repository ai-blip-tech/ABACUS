import {useRef,useState} from 'react';
import {isRoomId,writeRoomRecord} from '../public/in-my-room/project-store.mjs';
import {norrConfiguratorOrigin,roomDesignOrigin,roomReadyMessage,roomTransferMessage} from '../public/in-my-room/handoff.mjs';
import {useFurnitureLanguage} from './furniture-language';
import './furniture-in-my-room.css';

export type FurnitureRoomReference={
 name:string;
 image:Blob;
 size:{width:number;depth:number;height:number};
 description?:string;
};

export type FurnitureRoomAction={
 ready:boolean;
 capture:()=>Promise<FurnitureRoomReference>;
};

function waitForRoomTab(tab:Window,transfer:string){
 return new Promise<void>((resolve,reject)=>{
  const timer=window.setTimeout(()=>{
   window.removeEventListener('message',ready);
   reject(Error('Вкладка In My Room не ответила.'));
  },30000);
  function ready(event:MessageEvent){
   if(event.source!==tab||event.origin!==roomDesignOrigin||
      event.data?.type!==roomReadyMessage||event.data?.id!==transfer)return;
   window.clearTimeout(timer);
   window.removeEventListener('message',ready);
   resolve();
  }
  window.addEventListener('message',ready);
 });
}

export function FurnitureInMyRoom({action}:{action:FurnitureRoomAction}){
 const {language,t}=useFurnitureLanguage();
 const capturing=useRef(false);
 const [preparing,setPreparing]=useState(false);
 const [error,setError]=useState('');

 async function open(){
  if(!action.ready||capturing.current)return;
  const transfer=crypto.randomUUID();
  const configurator=new URL((window.top??window).location.href);
  const previousRoom=configurator.searchParams.get('inMyRoom');
  const room=isRoomId(previousRoom)?previousRoom:transfer;
  configurator.searchParams.delete('inMyRoom');

  const workspace=`/in-my-room/index.html?lang=${language}#${room}/${transfer}`;
  const crossOrigin=configurator.origin===norrConfiguratorOrigin;
  const tab=crossOrigin?window.open(roomDesignOrigin+workspace,'_blank'):null;
  if(crossOrigin&&!tab){
   setError('Разрешите открытие новой вкладки для In My Room.');
   return;
  }
  if(!crossOrigin)window.open(workspace,'_blank','noopener,noreferrer');
  capturing.current=true;
  setPreparing(true);
  setError('');
  try{
   const [product]=await Promise.all([action.capture(),tab?waitForRoomTab(tab,transfer):undefined]);
   const selection={product,configurator:configurator.href};
   if(tab)tab.postMessage({type:roomTransferMessage,id:transfer,selection},roomDesignOrigin);
   else await writeRoomRecord(`transfer:${transfer}`,selection);
  }catch(cause){
   const message=cause instanceof Error?cause.message:'Не удалось подготовить 3D-изображение.';
   setError(message);
   if(tab)tab.postMessage({type:roomTransferMessage,id:transfer,selection:{error:message}},roomDesignOrigin);
   else await writeRoomRecord(`transfer:${transfer}`,{error:message}).catch(()=>{});
  }finally{
   capturing.current=false;
   setPreparing(false);
  }
 }

 return <div className="rd-in-my-room-entry">
  <button type="button" className="rd-in-my-room-trigger" aria-label="In My Room"
   aria-busy={preparing} disabled={!action.ready||preparing} onClick={()=>void open()}>
   In My Room
  </button>
  {error&&<p role="alert" className="rd-in-my-room-capture-error">{t(error)}</p>}
 </div>;
}
