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

const samples=source.filter((sample):sample is UpholsterySample=>sample.kind==='fabric'||sample.kind==='leather');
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
 const available=(allowed??samples).filter(sample=>Boolean(caliaUpholsterySample(sample.id,removable)));
 const grouped=new Map<string,FurnitureUpholsteryCollection>();
 for(const sample of available){
  const key=JSON.stringify([sample.kind,sample.category,sample.collection]);
  const collection=grouped.get(key)??{name:sample.collection,category:sample.category,kind:sample.kind,colors:[]};
  collection.colors.push(sample);
  grouped.set(key,collection);
 }
 return <FurnitureUpholsteryPicker current={current} collections={[...grouped.values()]}
  categories={categoryOrder} onSelect={onSelect}/>;
}

type FurnitureUpholsterySample={id:string;label:string;code?:string;file:string};
export type FurnitureUpholsteryCollection={
 name:string;
 category:string;
 kind:FinishKind;
 colors:FurnitureUpholsterySample[];
};

export function FurnitureUpholsteryPicker({
 current,collections,categories,onSelect,materialKind,emptyLabel='Выберите обивку',showPriceCategories=true,
}:{
 current?:{id:string;label:string;collection?:string;code?:string;kind?:string};
 collections:readonly FurnitureUpholsteryCollection[];
 categories:readonly string[];
 onSelect:(id:string,collection:string)=>void;
 materialKind?:FinishKind;
 emptyLabel?:string;
 showPriceCategories?:boolean;
}){
 const {t}=useFurnitureLanguage();
 const [kind,setKind]=useState<FinishKind>(current?.kind==='leather'?'leather':'fabric');
 const hasFabric=collections.some(collection=>collection.kind==='fabric');
 const hasLeather=collections.some(collection=>collection.kind==='leather');
 const visibleKind=materialKind??(hasFabric&&hasLeather?kind:hasLeather?'leather':'fabric');
 return <>
  {!materialKind&&hasFabric&&hasLeather&&<div className="rd-table-material-types rd-puella-material-types" role="group" aria-label={t("Материал обивки")}>
   <button type="button" aria-pressed={visibleKind==='fabric'} onClick={()=>setKind('fabric')}>{t("Ткани")}</button>
   <button type="button" aria-pressed={visibleKind==='leather'} onClick={()=>setKind('leather')}>{t("Кожа")}</button>
  </div>}
  <p className="rd-puella-current" aria-live="polite">{current?[current.collection,current.code,t(current.label)].filter(Boolean).join(' · '):t(emptyLabel)}</p>
  <div className="rd-puella-collections" key={visibleKind}>
   {(showPriceCategories ? categories : ['']).map(category=>{
    const group=collections.filter(collection=>collection.kind===visibleKind&&(!showPriceCategories||collection.category===category));
    if(!group.length)return null;
    return <section className="rd-puella-category" key={category}
     aria-label={showPriceCategories ? t(`Ценовая категория ${category}`) : undefined}>
     {showPriceCategories && <h4>{t("Категория ")}{category}</h4>}
     {group.map(({name:collection,colors})=><details key={collection} name="puella-upholstery">
      <summary><span>{collection}</span><small>{colors.length}</small></summary>
      <div className="rd-furniture-texture-samples rd-puella-swatches" role="group" aria-label={collection}>
       {colors.map(sample=><button key={sample.id} type="button" aria-pressed={sample.id===current?.id}
        aria-label={[collection,sample.code,t(sample.label)].filter(Boolean).join(' ')} onClick={()=>onSelect(sample.id,collection)}>
        <img src={sample.file} alt="" loading="lazy" decoding="async"/>
        <span>{sample.code} {t(sample.label)}</span>
       </button>)}
      </div>
      {!colors.length&&<p>{t("Образцы уточняются")}</p>}
     </details>)}
    </section>;
   })}
  </div>
 </>;
}
