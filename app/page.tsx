import RoomDesignApp from './room-design-app';
import {appEntry,type EntrySearch} from '@/lib/app-entry';
import {lumenCatalogEnabled} from '@/lib/lumen-center-catalog';
import {lumenDesignerCards} from '@/lib/lumen-center-designers';

export default async function Home({searchParams}:{searchParams:Promise<EntrySearch>}){
 const featuredDesigners = lumenCatalogEnabled()
  ? lumenDesignerCards(["gilles-derain", "jacques-adnet", "paolo-cappello"])
  : [];
 const query = await searchParams;
 const entry = appEntry(query);
 return <RoomDesignApp {...entry} featuredDesigners={featuredDesigners} openLogin={entry.initialView === "home" && query.auth === "login"}/>;
}
