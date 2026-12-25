import {useFurnitureLanguage} from './furniture-language';
import {caliaBaseFinishSwatch,type CaliaBaseFinish} from './calia-metal-finishes';

export function CaliaBaseFinishPicker({current,options,onSelect}:{
 current:CaliaBaseFinish;options:readonly CaliaBaseFinish[];onSelect:(id:string)=>void;
}){
 return <FurnitureBaseFinishPicker current={current} options={options.map(finish=>({
  ...finish, image:caliaBaseFinishSwatch(finish.id),
 }))} onSelect={onSelect}/>;
}

type FinishOption={id:string;label:string;image?:string;colorSample?:string;shellColor?:string;onRequest?:boolean;disabled?:boolean;disabledReason?:string;note?:string};

export function FurnitureBaseFinishPicker({current,options,onSelect,label='Цвет опоры',initiallyOpen}:{
 label?:string;initiallyOpen?:boolean;current?:FinishOption;options:readonly FinishOption[];onSelect:(id:string)=>void;
}){
 const {t}=useFurnitureLanguage();
 const regular=options.filter(finish=>!finish.onRequest);
 const special=options.filter(finish=>finish.onRequest);
 const groups=[{label:'Стандартные отделки',finishes:regular},{label:'Специальные отделки',finishes:special}];
 return <div className="rd-puella-category rd-puella-base-finishes">
  <details open={initiallyOpen}>
   <summary><span>{t(label)}</span><small>{t(current?.label??"Выберите отделку")}</small></summary>
   {groups.filter(group=>group.finishes.length>0).map(group=><div key={group.label}>
    <h4>{t(group.label)}</h4>
    <div className="rd-furniture-texture-samples rd-puella-swatches" role="group" aria-label={t(group.label)}>
     {group.finishes.map(finish=><button key={finish.id} type="button" aria-pressed={current?.id===finish.id} disabled={finish.disabled}
      aria-label={finish.onRequest?t(`${finish.label}, цена по запросу`):t(finish.label)} onClick={()=>onSelect(finish.id)}>
      {finish.colorSample?<span aria-hidden="true" className="rd-calia-finish-color" style={{backgroundColor:finish.colorSample,backgroundImage:finish.shellColor ? `linear-gradient(135deg, ${finish.shellColor} 50%, ${finish.colorSample} 50%)` : undefined}}/>:
       finish.image?<img src={finish.image} alt="" loading="lazy" decoding="async"/>:null}
      <span>{t(finish.label)}</span>
      {finish.note&&<small>{t(finish.note)}</small>}{finish.disabled&&<small>{t(finish.disabledReason??"Образец уточняется")}</small>}{finish.onRequest&&<small>{t("Цена по запросу")}</small>}
     </button>)}
    </div>
   </div>)}
  </details>
 </div>;
}
