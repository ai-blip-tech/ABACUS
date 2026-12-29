import type { MeasureDoc } from "@/lib/measured-plan/measure-model";
import type { PlannerWallFinish } from "@/lib/planning-plan/wall-finishes";
import type { CoverProduct } from "@/lib/floor-2/model";
import type { Room } from "./surfaces";

export type LayoutDraft = {
  finishes?: Record<string, PlannerWallFinish>;
  rooms: Room[]; index: number; wall: number; side: number; selected: string;
};
export type LayoutTitle = {id:string; name:string; updated:string; guest?:boolean};
export type NamedLayout = Pick<LayoutTitle,"id"|"name"> & {
  plan: MeasureDoc;
  layout: LayoutDraft & {samples:CoverProduct[]};
};
const endpoint = "/api/account/porcelain-layouts";
const guestPrefix = "rd:porcelain:guest-layout:";

export async function layoutTitles(): Promise<LayoutTitle[]> {
  const response = await fetch(endpoint,{cache:"no-store"});
  if (response.ok) return response.json();
  if (response.status !== 401) throw Error("Не удалось загрузить сохранённые планировки.");
  return Object.keys(localStorage).filter(key => key.startsWith(guestPrefix)).map(key => {
    const {id,name,updated} = JSON.parse(localStorage.getItem(key)!);
    return {id,name,updated,guest:true};
  }).sort((a,b) => b.updated.localeCompare(a.updated));
}
export async function readLayout(id:string): Promise<NamedLayout> {
  const response = await fetch(endpoint+"?"+new URLSearchParams({id}),{cache:"no-store"});
  if (response.ok) return response.json();
  const guest = response.status === 401 && localStorage.getItem(guestPrefix+id);
  if (guest) return JSON.parse(guest);
  throw Error("Не удалось открыть сохранённую планировку.");
}
export async function writeLayout(value:NamedLayout) {
  const response = await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(value)});
  if (response.ok) return;
  if (response.status !== 401) throw Error("Не удалось сохранить планировку. Попробуйте ещё раз.");
  localStorage.setItem(guestPrefix+value.id,JSON.stringify({...value,updated:new Date().toISOString()}));
}

export async function deleteLayout(item: LayoutTitle) {
  if (item.guest) {
    localStorage.removeItem(guestPrefix + item.id);
    return;
  }
  const response = await fetch(endpoint + "?" + new URLSearchParams({id:item.id}), {method:"DELETE"});
  if (!response.ok) throw Error("Не удалось удалить планировку.");
}
