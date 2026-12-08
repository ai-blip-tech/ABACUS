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
 const {t,language}=useFurnitureLanguage();
 const retail=(price:number)=>language==='ru'?`${price.toLocaleString('ru-RU')} ₽`:formatCabinetEuro(price,language);
 return <>
  <h3>{t("Модули ")}{sofa.label}</h3>
  {message&&<p role="status">{t(message)}</p>}
  <div className="rd-cabinet-model-cards rd-calia-modular-cards">
   {sofa.modules.map(module=><button type="button" key={module.code}
    disabled={module.assetYaw===null||moduleCount>=modularSofaMaximumModules}
    onClick={()=>onAdd(module.code)} aria-label={t(`Добавить ${module.label} ${module.code}`)}>
    <img src={`/calia-configurator/assets/sofas/${sofa.id}-${module.code}.png`} alt="" loading="lazy"/>
    <b>{t(module.label)}</b>
    <small>{module.width} × {module.depth} × {module.height}{t(" мм")}</small>
    <small>{modularSofaArticle(sofa,module.code)}</small>
    {prices?.[module.code]&&<small className="rd-calia-modular-price">{retail(prices[module.code])}</small>}
    {module.assetYaw===null&&<small>{t("Ожидается 3D")}</small>}
   </button>)}
  </div>
 </>;
}
