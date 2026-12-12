import {useFurnitureLanguage} from './furniture-language';
import {useState} from 'react';
import {caliaArmchairs} from '../lib/calia-armchairs';
import {caliaFactorySofas} from '../lib/calia-factory-sofas';

const collections=['Superior','Premium','Modular'];
const sofas=[
 {id:'elisir',label:'Elisir',collection:'Superior'},
 {id:'taylor',label:'Taylor',collection:'Premium'},
 ...caliaFactorySofas,
];

export function CaliaModels({selected,onSelect,type}:{selected:string;onSelect:(id:string)=>void;type:'sofa'|'armchair'}){
 return <FurnitureModelPicker models={type==='sofa'?sofas:caliaArmchairs}
  collections={collections} selected={selected} onSelect={onSelect}/>;
}

export function FurnitureModelPicker({models:allModels,collections,selected,onSelect}:{
 models:readonly {id:string;label:string;collection:string}[];
 collections:readonly string[];
 selected:string;
 onSelect:(id:string)=>void;
}){
 const {t}=useFurnitureLanguage();
 const [collection,setCollection]=useState(allModels.find(model=>model.id===selected)?.collection??collections[0]);
 return <div className="rd-calia-chair-models rd-puella-category">
  {([...new Set([...collections,...allModels.map(model=>model.collection)])]).map(label=>{
   const models=allModels.filter(model=>model.collection===label);
   if(!models.length)return null;
   return <details key={label} open={collection===label} onToggle={event=>{
    if(event.currentTarget.open)setCollection(label);
   }}>
    <summary><span>{t(label)}</span><small>{models.length}</small></summary>
    <div className="rd-table-model-list">
     {models.map(model=><button key={model.id} type="button" aria-pressed={model.id===selected} onClick={()=>onSelect(model.id)}>{t(model.label)}</button>)}
    </div>
   </details>;
  })}
 </div>;
}
