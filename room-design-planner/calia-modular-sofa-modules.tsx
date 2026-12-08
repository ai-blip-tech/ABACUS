import {modularSofaArticle,modularSofaMaximumModules,type ModularSofaDefinition} from '../lib/calia-modular-sofas';

const retail=(price:number)=>`${price.toLocaleString('ru-RU')} ₽`;

export function CaliaModularSofaModules({sofa,moduleCount,prices,message,onAdd}:{
 sofa:ModularSofaDefinition;
 moduleCount:number;
 prices:Record<string,number>|undefined;
 message:string;
 onAdd:(code:string)=>void;
}){
 return <>
  <h3>Модули {sofa.label}</h3>
  {message&&<p role="status">{message}</p>}
  <div className="rd-cabinet-model-cards rd-calia-modular-cards">
   {sofa.modules.map(module=><button type="button" key={module.code}
    disabled={module.assetYaw===null||moduleCount>=modularSofaMaximumModules}
    onClick={()=>onAdd(module.code)} aria-label={`Добавить ${module.label} ${module.code}`}>
    <img src={`/calia-configurator/assets/sofas/${sofa.id}-${module.code}.png`} alt="" loading="lazy"/>
    <b>{module.label}</b>
    <small>{module.width} × {module.depth} × {module.height} мм</small>
    <small>{modularSofaArticle(sofa,module.code)}</small>
    {prices?.[module.code]&&<small className="rd-calia-modular-price">{retail(prices[module.code])}</small>}
    {module.assetYaw===null&&<small>Ожидается 3D</small>}
   </button>)}
  </div>
 </>;
}
