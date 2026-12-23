import { homeDescription, noIndex, publicPageMetadata } from "@/lib/public-seo";
import RoomDesignApp from './room-design-app';
import {appEntry,type EntrySearch} from '@/lib/app-entry';
import {lumenCatalogEnabled} from '@/lib/lumen-center-catalog';
import {lumenDesignerCards} from '@/lib/lumen-center-designers';

export async function generateMetadata({ searchParams }: { searchParams: Promise<EntrySearch> }) {
 const query = await searchParams;
 if (appEntry(query).initialView !== "home" || query.auth !== undefined) {
  return { title: "Рабочее пространство | Room Design", robots: noIndex };
 }
 return publicPageMetadata({
  path: "/",
  title: "Room Design — мебель, свет и ИИ для дизайна интерьера",
  description: homeDescription,
  image: "/images/room-design/magazine/couture.webp",
  imageAlt: "Бордовое кресло в интерьере Room Design",
 });
}

export default async function Home({searchParams}:{searchParams:Promise<EntrySearch>}){
 const featuredDesigners = lumenCatalogEnabled()
  ? lumenDesignerCards(["gilles-derain", "jacques-adnet", "paolo-cappello"])
  : [];
 const query = await searchParams;
 const entry = appEntry(query);
 return <RoomDesignApp {...entry} featuredDesigners={featuredDesigners} openLogin={entry.initialView === "home" && query.auth === "login"}/>;
}
