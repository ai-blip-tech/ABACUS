import { RoomRenderOrder } from './room-render-order';

export default async function RoomRenderOrderPage({searchParams}:{
  searchParams:Promise<{room?:string;transfer?:string;render?:string}>;
}) {
  const {room,transfer,render}=await searchParams;
  return <RoomRenderOrder room={room} transfer={transfer} render={render}/>;
}
