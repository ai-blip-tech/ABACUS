import {useFurnitureLanguage} from './furniture-language';
import {ModelPreviewButton,modelPreview} from './model-preview-button';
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
 return <FurnitureModelPicker models={(type==='sofa'?sofas:caliaArmchairs).map(({id,label,collection})=>({
  id,label,collection,preview:modelPreview('calia',id),
 }))}
  collections={collections} selected={selected} onSelect={onSelect}/>;
}

export function FurnitureModelPicker({models:allModels,collections,selected,onSelect}:{
 models:readonly {id:string;label:string;collection:string;preview?:string}[];
 collections:readonly string[];
 selected:string;
 onSelect:(id:string)=>void;
}){
 const {t,language}=useFurnitureLanguage();
 const byModel = new Intl.Collator('en', {sensitivity:'base', numeric:true});
 const byGroup = new Intl.Collator(language, {sensitivity:'base', numeric:true});
 const [collection,setCollection]=useState(allModels.find(model=>model.id===selected)?.collection??collections[0]);
 return <div className="rd-calia-chair-models rd-puella-category">
  {[...new Set([...collections,...allModels.map(model=>model.collection)])]
   .sort((a,b)=>byGroup.compare(t(a),t(b))).map(label=>{
   const models=allModels.filter(model=>model.collection===label)
    .sort((a,b)=>byModel.compare(t(a.label),t(b.label)));
   if(!models.length)return null;
   return <details key={label} open={collection===label} onToggle={event=>{
    if(event.currentTarget.open)setCollection(label);
   }}>
    <summary><span>{t(label)}</span><small>{models.length}</small></summary>
    <div className="rd-table-model-list">
     {models.map(model=><ModelPreviewButton preview={model.preview} key={model.id} type="button" aria-pressed={model.id===selected} onClick={()=>onSelect(model.id)}>{t(model.label)}</ModelPreviewButton>)}
    </div>
   </details>;
  })}
 </div>;
}
