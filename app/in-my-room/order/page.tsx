import { RoomRenderOrder } from './room-render-order';
import { furnitureLanguage } from '../../../public/in-my-room/furniture-locale.mjs';

export default async function RoomRenderOrderPage({searchParams}:{
  searchParams:Promise<{room?:string;transfer?:string;render?:string;lang?:string;mode?:string}>;
}) {
  const {room,transfer,render,lang,mode}=await searchParams;
  return <RoomRenderOrder room={room} transfer={transfer} render={render} layout={mode === "layout"} language={furnitureLanguage(lang)??'ru'}/>;
}
