import RoomDesignApp from './room-design-app';
import {appEntry,type EntrySearch} from '@/lib/app-entry';
import {lumenCatalogEnabled} from '@/lib/lumen-center-catalog';
import {lumenDesignerCards} from '@/lib/lumen-center-designers';

export default async function Home({searchParams}:{searchParams:Promise<EntrySearch>}){
 const featuredDesigners = lumenCatalogEnabled()
  ? lumenDesignerCards(["gilles-derain", "jacques-adnet", "paolo-cappello"])
  : [];
 return <RoomDesignApp {...appEntry(await searchParams)} featuredDesigners={featuredDesigners}/>;
}
