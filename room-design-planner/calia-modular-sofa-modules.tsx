import {useFurnitureLanguage} from './furniture-language';
import {formatCabinetEuro} from './cabinet-currency';
import {modularSofaArticle,modularSofaMaximumModules,type ModularSofaDefinition} from '../lib/calia-modular-sofas';

export function CaliaModularSofaModules({sofa,moduleCount,prices,message,onAdd}:{
 sofa:ModularSofaDefinition;
 moduleCount:number;
 prices:Record<string,number>|undefined;
 message:string;
 onAdd:(code:string)=>void;
}){
 return <FurnitureModuleCards label={sofa.label} moduleCount={moduleCount} prices={prices} message={message}
  onAdd={onAdd} modules={sofa.modules.map(module=>({
   ...module, image:`/calia-configurator/assets/sofas/${sofa.id}-${module.code}.png`,
   article:modularSofaArticle(sofa,module.code), ready:module.assetYaw!==null,
  }))}/>;
}

type ModuleCard={code:string;label:string;image:string;article:string;ready:boolean;width?:number;depth?:number;height?:number};

export function FurnitureModuleCards({label,modules,moduleCount,prices,message,onAdd}:{
 label:string;
 modules:readonly ModuleCard[];
 moduleCount:number;
 prices?:Record<string,number>;
 message?:string;
 onAdd:(code:string)=>void;
}){
 const {t,language}=useFurnitureLanguage();
 const retail=(price:number)=>language==='ru'?`${price.toLocaleString('ru-RU')} ₽`:formatCabinetEuro(price,language);
 return <>
  <h3>{t("Модули ")}{label}</h3>
  {message&&<p role="status">{t(message)}</p>}
  <div className="rd-cabinet-model-cards rd-calia-modular-cards">
   {modules.map(module=><button type="button" key={module.code}
    disabled={!module.ready||moduleCount>=modularSofaMaximumModules}
    onClick={()=>onAdd(module.code)} aria-label={t(`Добавить ${module.label} ${module.code}`)}>
    <img src={module.image} alt="" loading="lazy"/>
    <b>{t(module.label)}</b>
    {module.width&&<small>{[module.width,module.depth,module.height].filter(value=>value!==undefined).join(" × ")}{t(" мм")}</small>}
    <small>{module.article}</small>
    {prices?.[module.code]&&<small className="rd-calia-modular-price">{retail(prices[module.code])}</small>}
    {!module.ready&&<small>{t("Ожидается 3D")}</small>}
   </button>)}
  </div>
 </>;
}
