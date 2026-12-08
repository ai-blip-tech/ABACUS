import {useFurnitureLanguage} from './furniture-language';
import {caliaBaseFinishSwatch,type CaliaBaseFinish} from './calia-metal-finishes';

export function CaliaBaseFinishPicker({current,options,onSelect}:{
 current:CaliaBaseFinish;options:readonly CaliaBaseFinish[];onSelect:(id:string)=>void;
}){
 const {t}=useFurnitureLanguage();
 const regular=options.filter(finish=>!finish.onRequest);
 const special=options.filter(finish=>finish.onRequest);
 const groups=[{label:'Стандартные отделки',finishes:regular},{label:'Специальные отделки',finishes:special}];
 return <div className="rd-puella-category rd-puella-base-finishes">
  <details>
   <summary><span>{t("Цвет опоры")}</span><small>{t(current.label)}</small></summary>
   {groups.filter(group=>group.finishes.length>0).map(group=><div key={group.label}>
    <h4>{t(group.label)}</h4>
    <div className="rd-furniture-texture-samples rd-puella-swatches" role="group" aria-label={t(group.label)}>
     {group.finishes.map(finish=><button key={finish.id} type="button" aria-pressed={current.id===finish.id}
      aria-label={finish.onRequest?t(`${finish.label}, цена по запросу`):t(finish.label)} onClick={()=>onSelect(finish.id)}>
      {finish.colorSample?<span aria-hidden="true" className="rd-calia-finish-color" style={{backgroundColor:finish.colorSample}}/>:
       <img src={caliaBaseFinishSwatch(finish.id)} alt="" loading="lazy" decoding="async"/>}
      <span>{t(finish.label)}</span>
      {finish.onRequest&&<small>{t("Цена по запросу")}</small>}
     </button>)}
    </div>
   </div>)}
  </details>
 </div>;
}
