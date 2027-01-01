import { homeDescription, noIndex, publicPageMetadata } from "@/lib/public-seo";
import RoomDesignApp from './room-design-app';
import {appEntry,type EntrySearch} from '@/lib/app-entry';
import { publicDesignerProfile } from '@/lib/public-designers';

const homepageDesigners = [
 { brand: "lumen-center", slug: "jacques-adnet" },
 { brand: "calia-italia", slug: "saverio-calia" },
 { brand: "laudarte", slug: "olga-podolskaya" },
];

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
 const query = await searchParams;
 const entry = appEntry(query);
 const featuredDesigners = entry.initialView === "home" ? homepageDesigners.flatMap(({ brand, slug }) => {
  const profile = publicDesignerProfile(brand, slug);
  if (!profile) return [];
  const { name, role, brand: factory, href, image } = profile;
  return [{ name, role, brand: factory, href, image }];
 }) : [];
 return <RoomDesignApp {...entry} featuredDesigners={featuredDesigners} openLogin={entry.initialView === "home" && query.auth === "login"}/>;
}
