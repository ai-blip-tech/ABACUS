import {useRef,useState} from 'react';
import {isRoomId,writeRoomRecord} from '../public/in-my-room/project-store.mjs';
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

export function FurnitureInMyRoom({action}:{action:FurnitureRoomAction}){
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

  window.open(`/in-my-room/index.html#${room}/${transfer}`,'_blank','noopener,noreferrer');
  capturing.current=true;
  setPreparing(true);
  setError('');
  try{
   const product=await action.capture();
   await writeRoomRecord(`transfer:${transfer}`,{product,configurator:configurator.pathname+configurator.search});
  }catch(cause){
   const message=cause instanceof Error?cause.message:'Не удалось подготовить 3D-изображение.';
   setError(message);
   await writeRoomRecord(`transfer:${transfer}`,{error:message}).catch(()=>{});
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
  {error&&<p role="alert" className="rd-in-my-room-capture-error">{error}</p>}
 </div>;
}
