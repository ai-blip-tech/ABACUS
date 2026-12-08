import {useFurnitureLanguage} from './furniture-language';
import {useState} from 'react';
import source from './puella-upholstery.json';
import type {CaliaFabric} from './calia-configurator-scene';

type FinishKind='fabric'|'leather';
type UpholsterySample=CaliaFabric & {
 collection:string;
 category:string;
 kind:FinishKind;
 standard:boolean;
};

const samples:UpholsterySample[]=source;
const byId=new Map(samples.map(sample=>[sample.id,sample]));
const categoryOrder=['TA','TB','TC','TD','TE','TF','12','15','20','40'];

export function caliaUpholsterySample(id:string,removable:boolean){
 const sample=byId.get(id);
 return sample&&(removable?sample.kind==='fabric':sample.standard)?sample:undefined;
}

export function caliaArmchairUpholstery(categories:readonly string[],removable:boolean,excluded:readonly string[]=[]){
 return samples.filter(sample=>categories.includes(sample.category)&&!excluded.some(collection=>collection.toLowerCase()===sample.collection.toLowerCase())
  &&!!caliaUpholsterySample(sample.id,removable));
}

export function CaliaUpholstery({current,removable,onSelect,allowed}:{
 current:CaliaFabric;removable:boolean;onSelect:(id:string)=>void;allowed?:readonly UpholsterySample[];
}){
 const {t}=useFurnitureLanguage();
 const [kind,setKind]=useState<FinishKind>(current.kind==='leather'?'leather':'fabric');
 const available=allowed??samples;
 const hasFabric=available.some(sample=>sample.kind==='fabric');
 const hasLeather=!removable&&available.some(sample=>sample.kind==='leather');
 const visibleKind=hasFabric&&hasLeather?kind:hasLeather?'leather':'fabric';
 const grouped=new Map<string,Map<string,UpholsterySample[]>>();
 for(const sample of available){
  if(sample.kind!==visibleKind||!caliaUpholsterySample(sample.id,removable))continue;
  if(!grouped.has(sample.category))grouped.set(sample.category,new Map());
  const collections=grouped.get(sample.category)!;
  if(!collections.has(sample.collection))collections.set(sample.collection,[]);
  collections.get(sample.collection)!.push(sample);
 }

 return <>
  {hasFabric&&hasLeather&&<div className="rd-table-material-types rd-puella-material-types" role="group" aria-label={t("Материал обивки")}>
   <button type="button" aria-pressed={visibleKind==='fabric'} onClick={()=>setKind('fabric')}>{t("Ткани")}</button>
   <button type="button" aria-pressed={visibleKind==='leather'} onClick={()=>setKind('leather')}>{t("Кожа")}</button>
  </div>}
  <p className="rd-puella-current" aria-live="polite">{[current.collection,current.code,t(current.label)].filter(Boolean).join(' · ')}</p>
  <div className="rd-puella-collections" key={visibleKind}>
   {categoryOrder.map(category=>{
    const collections=grouped.get(category);
    if(!collections?.size)return null;
    return <section className="rd-puella-category" key={category} aria-label={t(`Ценовая категория ${category}`)}>
     <h4>{t("Категория ")}{category}</h4>
     {[...collections].map(([collection,colors])=><details key={collection} name="puella-upholstery">
      <summary><span>{collection}</span><small>{colors.length}</small></summary>
      <div className="rd-furniture-texture-samples rd-puella-swatches" role="group" aria-label={collection}>
       {colors.map(sample=><button key={sample.id} type="button" aria-pressed={sample.id===current.id}
        aria-label={[collection,sample.code,t(sample.label)].filter(Boolean).join(' ')} onClick={()=>onSelect(sample.id)}>
        <img src={sample.file} alt="" loading="lazy" decoding="async"/>
        <span>{sample.code} {t(sample.label)}</span>
       </button>)}
      </div>
     </details>)}
    </section>;
   })}
  </div>
 </>;
}
