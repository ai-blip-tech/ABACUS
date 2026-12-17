import {useFurnitureLanguage} from './furniture-language';
import {useEffect,useMemo,useRef,useState,type KeyboardEvent} from 'react';
import {caliaChairExcludedCollections,type CaliaFactoryModel,type CaliaFactoryOption} from '../lib/calia-armchairs';
import {CaliaScene,type CaliaChairAsset} from './calia-configurator-scene';
import {CaliaUpholstery,caliaArmchairUpholstery,caliaUpholsterySample} from './calia-upholstery-picker';
import {CaliaModels} from './calia-models';
import {CabinetFavorites} from './cabinet-favorites';
import {CabinetOrder} from './cabinet-order';
import type {CabinetOrderProduct} from '../lib/cabinet-order';
import type {CaptureCabinet} from './cabinet-photo';
import {CabinetPriceFooter} from './cabinet-price-footer';
import {CaliaBaseFinishPicker} from './calia-base-finish-picker';
import {caliaArmchairBaseFinishes,caliaBaseFinishes} from './calia-metal-finishes';
import {useCaliaQuote} from './use-calia-quote';
import {CabinetSelect} from './cabinet-select';
import {FurnitureViewTools} from './cabinet-specification-controls';
import {FurnitureConfiguratorHeader} from './furniture-configurator-header';
import {useFurnitureDraftAutosave,writeFurnitureDraft} from './furniture-configurator-draft';
import {catalogSpecificationScope,type CabinetSpecification} from './cabinet-specification';
import {useFurnitureSpecification} from './use-furniture-specification';

import {modularSofaArticle,modularSofaDefinition,modularSofaMaximumModules,type ModularSofaDefinition} from '../lib/calia-modular-sofas';
import {modularSofaLayout,modularSofaPlacements,initialModularSofaComposition,moveModularSofaModule,readModularSofaComposition,type ModularSofaPlacement} from './calia-modular-sofa-layout';
import {CaliaModularSofaModules} from './calia-modular-sofa-modules';

const panels=[['models','Модели'],['shape','Комплектация'],['fabric','Обивка']] as const;
const fallbackFabric=caliaUpholsterySample('beige',false)!;
type ModuleSelection={id:string;source:'scene'|'library'};
type RelaxMode='overview'|'modules'|'recliner';
type ReclinerSide='left'|'right';
function fabricLabel(sample:typeof fallbackFabric){
 return [`${sample.kind==='leather'?'Кожа':'Ткань'} ${sample.collection} ${sample.code}`,sample.label,sample.category].join(' · ');
}

function readDraft(model:CaliaFactoryModel,storageKey:string,modularSofa?:ModularSofaDefinition){
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
  const option=model.options.find(item=>item.id===saved?.option);
  if(option){
   const legacyModules=(modularSofa?.id==='fox-trot-2'||modularSofa?.id==='fox-trot-relax'&&option.id.startsWith('corner-'))&&saved.composition===undefined
    ?option.article.split(' + ').map((article,index)=>({id:`legacy-${index}`,code:article.split('-').at(-1)})):undefined;
   const relaxMode:RelaxMode=saved.relaxMode==='modules'||saved.relaxMode==='recliner'||saved.relaxMode==='overview'
    ?saved.relaxMode:option.id.startsWith('electric-')?'recliner':legacyModules?'modules':'overview';
   return {option,fabricId:typeof saved.fabric==='string'?saved.fabric:'',baseFinishId:typeof saved.baseFinish==='string'?saved.baseFinish:'',
    composition:modularSofa?readModularSofaComposition(modularSofa,saved.composition??legacyModules):initialModularSofaComposition,relaxMode,
    open:saved.open===true,
    openRecliners:new Set<ReclinerSide>((Array.isArray(saved.openRecliners)?saved.openRecliners:[])
     .filter((side:unknown)=>side==='left'||side==='right'))};
  }
 }catch{}
 return {option:model.options[0],fabricId:'',baseFinishId:'',composition:initialModularSofaComposition,relaxMode:'overview' as RelaxMode,
  open:false,openRecliners:new Set<ReclinerSide>()};
}

export function CaliaFactoryModelConfigurator({model,onSelect,type}:{model:CaliaFactoryModel;onSelect:(id:string)=>void;type:'sofa'|'armchair'}){
 const {t}=useFurnitureLanguage();
 const sofa=type==='sofa';
 const storageKey=`roomdesign:calia:${sofa?'sofa':'chair'}:${model.id}`;
 const dialog=useRef<HTMLDialogElement>(null);
 const capture=useRef<CaptureCabinet|null>(null);
 const moduleLibrary=modularSofaDefinition(model.id);
 const isFoxTrotRelax=model.id==='fox-trot-relax';
 const [draft,setDraft]=useState(()=>readDraft(model,storageKey,moduleLibrary));
 const modularSofa=!isFoxTrotRelax||draft.relaxMode==='modules'?moduleLibrary:undefined;
 const [panel,setPanel]=useState<typeof panels[number][0]>(modularSofa?'shape':'models');
 const [open,setOpen]=useState(draft.open);
 const [openRecliners,setOpenRecliners]=useState<ReadonlySet<ReclinerSide>>(draft.openRecliners);
 const singleReclinerSide=useRef<ReclinerSide>(draft.option.id==='electric-right'?'right':'left');
 const [swivelAngle,setSwivelAngle]=useState(0);
 const [saved,setSaved]=useState(false);
 const [ready,setReady]=useState(false);
 const [previewReady,setPreviewReady]=useState(false);
 const [assetError,setAssetError]=useState('');
 const [error,setError]=useState('');
 const [showDimensions,setShowDimensions]=useState(false);
 const [opening,setOpening]=useState(false);
 const [order,setOrder]=useState<{product:CabinetOrderProduct;photo:Blob}|null>(null);
 const [moduleSelection,setModuleSelection]=useState<ModuleSelection>();
 const [fabricModuleId,setFabricModuleId]=useState<string>();
 const [assemblyMessage,setAssemblyMessage]=useState('');
 const copiedModule=useRef<Pick<ModularSofaPlacement,'code'|'fabricId'>>(undefined);
 const option=draft.option;
 const hasOpenRecliner=open||openRecliners.size>0;
 const composition=useMemo(()=>modularSofa?modularSofaLayout(modularSofa,draft.composition):null,[modularSofa,draft.composition]);
 const slidingUpholstery=model.id==='sommier'||model.id==='toby-wing';
 const hasMotion=!slidingUpholstery&&!!(option.openAsset||option.openParts);
 const allowed=useMemo(()=>caliaArmchairUpholstery(modularSofa?.categories??option.upholsteryCategories??Object.keys(option.categories),option.removable,
  option.upholsteryExclusions??caliaChairExcludedCollections[model.id]).filter(sample=>
   !option.upholsteryCollections||option.upholsteryCollections.includes(sample.collection)),[modularSofa,model.id,option]);
 const sample=allowed.find(candidate=>candidate.id===draft.fabricId)??allowed.find(candidate=>candidate.id===fallbackFabric.id)??allowed[0];
 const fabric=sample??fallbackFabric;
 const fabricsById=useMemo(()=>new Map(allowed.map(item=>[item.id,item])),[allowed]);
 const moduleFabrics=composition?.modules.map(item=>fabricsById.get(item.fabricId??'')??fabric);
 const fabricModule=composition?.modules.find(item=>item.id===fabricModuleId);
 const currentUpholstery=fabricModule?fabricsById.get(fabricModule.fabricId??'')??sample:sample;
 const [widthMm,depthMm,heightMm]=composition?[composition.width,composition.depth,composition.height]:option.dimensions;
 const dimensions:[number,number,number]=[(widthMm??0)/1000,(heightMm??0)/1000,(depthMm??0)/1000];
 const size={width:widthMm??0,depth:depthMm??0,height:heightMm??0};
 const sizeLabel=dimensions.every(Boolean)?`${size.width} × ${size.depth} × ${size.height} мм`:'';
 const baseOptions=useMemo(()=>sofa?caliaBaseFinishes(option.baseFinishIds??[]):caliaArmchairBaseFinishes(model.id,option.article),[sofa,model.id,option]);
 const baseFinish=baseOptions.find(finish=>finish.id===draft.baseFinishId)??baseOptions[0];
 const draftSnapshot=useMemo(()=>({option:option.id,fabric:sample?.id??'',baseFinish:baseFinish?.id??'',
  ...(moduleLibrary?{composition:draft.composition}:{}),...(isFoxTrotRelax?{relaxMode:draft.relaxMode}:{}),open,openRecliners:[...openRecliners],
 }),[option.id,sample?.id,baseFinish?.id,moduleLibrary,draft.composition,isFoxTrotRelax,draft.relaxMode,open,openRecliners]);
 useFurnitureDraftAutosave(draftSnapshot,persistDraft,()=>setError('Не удалось сохранить комплектацию.'));
 const finish=sample?fabricLabel(sample):'Уточняется';
 const chair=useMemo<CaliaChairAsset>(()=>({
  file:open&&option.openAsset?option.openAsset:option.asset,depth:(hasOpenRecliner?option.openDepth??size.depth:size.depth)/10,
  height:(hasOpenRecliner?option.openHeight??size.height:size.height)/10,cameraDepth:(option.openDepth??size.depth)/10,cameraHeight:size.height/10,
  baseMaterials:[...(open?option.openBaseMaterials??option.baseMaterials??[]:option.baseMaterials??[])],
  baseMeshes:option.baseMeshes,basePartHeight:option.basePartHeight,basePartBottomLimit:option.basePartBottomLimit,
  ignoredMeshes:option.ignoredMeshes,
  accentMaterials:option.accentMaterials,accentMaterial:option.accentMaterial,
  poseLabel:hasMotion||option.animatedRecliner?(option.poseLabel??'реклайнер'):undefined,
  animatedRecliner:option.animatedRecliner,
  product:sofa?'диван':'кресло',
  adjustableBackrest:model.id==='nicolas-divano'||model.id==='paride'||model.id==='romeo-relax'||model.id==='skyline'||slidingUpholstery?{
   model:model.id==='nicolas-divano'?'nicolas':model.id,configuration:option.id,
  }:undefined,
  parts:composition?.parts??(option.independentRecliners
   ?option.parts?.map((part,index)=>openRecliners.has(index===0?'left':'right')?option.openParts?.[index]??part:part)
   :open?option.openParts??option.parts:option.parts),
 }),[composition,hasMotion,hasOpenRecliner,model.id,open,openRecliners,option,size.depth,size.height,slidingUpholstery,sofa]);
 const title=`${sofa?'Диван':'Кресло'} ${model.label} · Calia Italia`;
 const quoteKey=sample&&modularSofa?new URLSearchParams({
  modules:composition?.modules.map((item,index)=>`${item.code}:${moduleFabrics?.[index].category??sample.category}`).sort().join(',')??'',
  category:sample.category,
 }).toString():sample&&option.categories[sample.category]&&!baseFinish?.onRequest?
  new URLSearchParams({configuration:option.id,category:sample.category}).toString():'';
 const {display:price,pending,failed,priceLabel,rublePriceLabel,priceInCents,rate,modulePrices}=useCaliaQuote(quoteKey?`${model.id}?${quoteKey}`:'',baseFinish?.onRequest?'Фабрика уточнит стоимость специальной отделки.':'Цена выбранной комплектации уточняется.');
 const technical=model.technical[option.removable&&model.technical.length>1?1:0];
 const fingerprint=JSON.stringify([sofa?'calia-factory-sofa':'calia-chair',model.id,
  composition?composition.modules.map(({code,left,top,turn},index)=>[
   code,left,top,turn,...(moduleFabrics?.[index].id!==fabric.id?[moduleFabrics?.[index].id]:[]),
  ]):option.id,sample?.id??null,baseFinish?.id??null]);
 const specification=useFurnitureSpecification(catalogSpecificationScope,null,null,setError);
 const favorite=specification.items?.find(item=>item.fingerprint===fingerprint);
 const groups=sofa?[...new Set(model.options.map(variant=>variant.group))]:[];
 const versions=sofa?model.options.filter(variant=>variant.group===option.group):[];
 const relaxRecliner=draft.relaxMode==='recliner'&&isFoxTrotRelax;
 const independentRecliners=relaxRecliner&&option.independentRecliners;

 useEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>element?.close();
 },[]);

 function selectOption(next:CaliaFactoryOption){
  if(next===option)return;
  if(next.asset!==option.asset||next.parts||next.mirrored!==option.mirrored||next.animatedRecliner!==option.animatedRecliner||open)setReady(false);
  setOpen(false);
  if(openRecliners.size)setOpenRecliners(new Set());
  setSwivelAngle(0);
  setDraft(current=>({...current,option:next}));
  setSaved(false);
 }
 function selectRelaxMode(mode:Exclude<RelaxMode,'overview'>){
  if(draft.relaxMode===mode)return;
  const next=mode==='recliner'&&!option.id.startsWith('electric-')
   ?model.options.find(item=>item.id===`electric-${singleReclinerSide.current}`)??option:option;
  setReady(false);
  setOpen(false);
  setOpenRecliners(new Set());
  setFabricModuleId(undefined);
  selectModule(undefined);
  setDraft(current=>({...current,relaxMode:mode,option:next}));
  setSaved(false);
 }
 function changeFabric(id:string){
  if(!fabricsById.has(id))return;
  if(fabricModule){
   if(id===currentUpholstery?.id)return;
   changeModuleFabric(fabricModule.id,id===fabric.id?undefined:id);
   return;
  }
  if(id===fabric.id&&!draft.composition.some(item=>item.fabricId))return;
  if(!modularSofa)setReady(false);
  setSaved(false);
  setDraft(current=>({...current,fabricId:id,composition:modularSofa?current.composition.map(item=>({...item,fabricId:undefined})):current.composition}));
 }
 function changeModuleFabric(id:string,next?:string){
  setSaved(false);
  setDraft(current=>({...current,composition:current.composition.map(item=>item.id===id?{...item,fabricId:next}:item)}));
 }
 function toggleRecliner(){
  if(!hasMotion||(!ready&&!assetError))return;
  setReady(false);
  setOpen(value=>!value);
 }
 function toggleReclinerSide(side:ReclinerSide){
  if(!ready&&!assetError)return;
  setReady(false);
  setOpenRecliners(current=>{
   const next=new Set(current);
   if(!next.delete(side))next.add(side);
   return next;
  });
 }
 function turnChair(){
  if(ready&&option.swivel)setSwivelAngle(angle=>angle+Math.PI/2);
 }
 function selectModule(selection:ModuleSelection|undefined){
  setModuleSelection(selection);
  setAssemblyMessage('');
 }
 function changeAssembly(next:ModularSofaPlacement[],reloadAssets:boolean){
  if(reloadAssets)setReady(false);
  setSaved(false);
  setDraft(current=>({...current,composition:next}));
 }
 function addModule(code:string,fabricId?:string,source:ModuleSelection['source']='library'){
  if(!composition||!modularSofa)return false;
  if(composition.modules.length>=modularSofaMaximumModules){
   setAssemblyMessage('Достигнуто максимальное число модулей.');
   return false;
  }
  const id=crypto.randomUUID();
  const next=modularSofaLayout(modularSofa,[...modularSofaPlacements(composition),{id,code,fabricId}]);
  if(next.overlap){
   setAssemblyMessage('Для следующего модуля здесь нет места.');
   return false;
  }
  changeAssembly(modularSofaPlacements(next),true);
  selectModule({id,source});
  return true;
 }
 function removeModularSofaModule(id:string){
  if(!composition)return;
  const remaining=modularSofaPlacements(composition).filter(item=>item.id!==id);
  if(remaining.length===composition.modules.length)return;
  changeAssembly(remaining,true);
  if(moduleSelection?.id===id)selectModule(undefined);
  if(fabricModuleId===id)setFabricModuleId(undefined);
 }
 function handleAssemblyKeys(event:KeyboardEvent<HTMLDialogElement>){
  if(order||event.defaultPrevented||event.repeat||event.altKey||event.shiftKey||
   event.target instanceof HTMLElement&&event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))return;
  const selected=composition?.modules.find(item=>item.id===moduleSelection?.id);
  const key=event.key.toLowerCase();
  if(event.ctrlKey||event.metaKey){
   if((key==='c'||event.code==='KeyC')&&selected){
    event.preventDefault();
    copiedModule.current={code:selected.code,fabricId:selected.fabricId};
   }else if((key==='v'||event.code==='KeyV')&&copiedModule.current){
    event.preventDefault();
    addModule(copiedModule.current.code,copiedModule.current.fabricId,'scene');
   }
  }else if(key==='delete'&&selected){
   event.preventDefault();
   removeModularSofaModule(selected.id);
  }else if(key==='escape'&&selected){
   event.preventDefault();
   selectModule(undefined);
  }
 }
 function persistDraft(value:typeof draftSnapshot){writeFurnitureDraft(storageKey,value);}
 function save(){
  try{persistDraft(draftSnapshot);setSaved(true);}
  catch{setError('Не удалось сохранить комплектацию.');}
 }
 async function photograph(){
  if(!capture.current||!ready)throw Error('Дождитесь загрузки 3D-модели.');
  return capture.current(dimensions,1);
 }
 async function captureRoomReference(){
  const {view}=await photograph();
  const upholstery=composition?.modules.map((item,index)=>
   `${item.module.label} — ${fabricLabel(moduleFabrics?.[index]??fabric)}`).join(' / ');
  return {
   name:title,image:view,
   size:hasOpenRecliner?{width:option.openWidth??size.width,depth:option.openDepth??size.depth,height:option.openHeight??size.height}:size,
   description:[upholstery||`${option.label} · ${finish}`,baseFinish?.label].filter(Boolean).join(' · '),
  };
 }
 async function orderChair(){
  setOpening(true);
  try{
   const {view}=await photograph();
   const moduleFinishes=composition&&moduleFabrics?.some(item=>item.id!==fabric.id)
    ?composition.modules.map((item,index)=>`${index+1}. ${item.module.label} — ${fabricLabel(moduleFabrics[index])}`).join(' / '):undefined;
   setOrder({photo:view,product:{name:title,dimensions:sizeLabel,finish:moduleFinishes??(baseFinish?`${finish} · Опора — ${baseFinish.label}`:finish),construction:composition?composition.modules.map(item=>item.module.label).join(' + '):option.label,price:priceLabel,
    article:modularSofa&&composition?composition.modules.map(item=>modularSofaArticle(modularSofa,item.code)).join(' + '):option.article,articleLabel:'Артикул Calia Italia'}});
  }catch(cause){setError(cause instanceof Error?cause.message:'Не удалось открыть форму заказа.');}
  finally{setOpening(false);}
 }
 async function prepareSpecification():Promise<CabinetSpecification>{
  const finishes=[{surface:'Обивка',material:finish}];
  if(baseFinish)finishes.push({surface:'Опора',material:baseFinish.label});
  const modules=modularSofa&&composition?composition.modules.map(({code,module},index)=>({
   article:modularSofaArticle(modularSofa,code),type:module.label,size:{width:module.width,depth:module.depth,height:module.height},
   finishes:[{surface:'Обивка',material:fabricLabel(moduleFabrics?.[index]??fabric)}],
  })):[{article:option.article,type:option.label,size,finishes}];
  return {scope:catalogSpecificationScope,fingerprint,createdAt:Date.now(),name:title,factory:'calia-italia',size,price:rublePriceLabel,priceInCents,
   modules,photos:await photograph()};
 }

 return <dialog ref={dialog} className="rd-furniture-surface-editor rd-cabinet-editor rd-calia-editor rd-table-editor"
  aria-label={t("Конфигуратор мебели Calia Italia")} onCancel={event=>event.preventDefault()}
  onKeyDown={modularSofa?handleAssemblyKeys:undefined}>
  <FurnitureConfiguratorHeader factory="calia-italia" productType={type} inMyRoom={{ready,capture:captureRoomReference}}
   saveAction={<button type="button" disabled={!ready&&(!modularSofa||draft.composition.length>0)} onClick={save}>{saved?t('Сохранено'):t('Сохранить')}</button>}
   onProductTypeChange={next=>{
   if(next!==type)window.top?.location.assign(`/catalog/configurator/calia-italia${next==='armchair'?'?type=armchair':''}`);
  }}>
   <button type="button" onClick={()=>window.top?.location.assign('/catalog/brands/calia-italia')}>{t("Назад в каталог")}</button>
   <CabinetFavorites items={specification.items} rate={null} busy={specification.busy} onRemove={specification.remove} printCount={specification.savedProposalCount} onPrint={()=>void specification.print()}/>
  </FurnitureConfiguratorHeader>
  <div className="rd-cabinet-workspace">
   <aside className="rd-cabinet-sidebar">
    <nav className="rd-cabinet-tabs" aria-label={t("Настройки Calia Italia")}>
     {panels.map(([id,label])=><button type="button" key={id} aria-pressed={id===panel} onClick={()=>{
      setFabricModuleId(undefined);
      setPanel(id);
     }}>{t(label)}</button>)}
    </nav>
    {isFoxTrotRelax&&panel==='shape'&&<div className="rd-table-model-list rd-calia-relax-modes" role="group" aria-label={t("Комплектация Fox Trot Relax")}>
     <button type="button" aria-pressed={draft.relaxMode==='modules'} onClick={()=>selectRelaxMode('modules')}>{t("Модули")}</button>
     <button type="button" aria-pressed={relaxRecliner} onClick={()=>selectRelaxMode('recliner')}>{t("Диван с реклайнером")}</button>
    </div>}
    <div className={`rd-cabinet-panel rd-calia-panel${modularSofa&&panel==='shape'?' rd-calia-modular-panel':''}`}>
     {error&&<p role="alert">{t(error)}</p>}
     {panel==='models'?<section><h3>{sofa?t('Диваны'):t('Кресла')}</h3><CaliaModels type={type} selected={model.id} onSelect={onSelect}/></section>:<section>
      {!(panel==='shape'&&(modularSofa||isFoxTrotRelax))&&<>
       <p className="rd-cabinet-model-code">{t(model.label)}</p>
       <h3>{panel==='shape'?t('Комплектация'):fabricModule?t(`Обивка модуля ${composition!.modules.indexOf(fabricModule)+1}`):modularSofa?t('Обивка всех модулей'):t('Обивка')}</h3>
      </>}
      {panel==='shape'?<>
       {modularSofa&&composition&&<CaliaModularSofaModules sofa={modularSofa} moduleCount={composition.modules.length} prices={modulePrices}
        message={assemblyMessage} onAdd={addModule}/>}
       {relaxRecliner&&<>
        <div className="rd-cabinet-finish-field rd-calia-field"><span>{t("Версия")}</span>
         <CabinetSelect label={t("Версия")} value={independentRecliners?'both':'single'} options={[
          {value:'single',label:'2020 мм · один реклайнер'},{value:'both',label:'2020 мм · два реклайнера'},
         ]} onChange={id=>selectOption(model.options.find(item=>item.id===`electric-${id==='single'?singleReclinerSide.current:'both'}`)!)}/>
        </div>
        {!independentRecliners&&<div className="rd-cabinet-finish-field rd-calia-field"><span>{t("Сторона")}</span>
         <CabinetSelect label={t("Сторона")} value={option.id} options={[
          {value:'electric-left',label:'Слева'},{value:'electric-right',label:'Справа'},
         ]} onChange={id=>{
          singleReclinerSide.current=id==='electric-right'?'right':'left';
          selectOption(model.options.find(item=>item.id===id)!);
         }}/>
        </div>}
       </>}
       {!isFoxTrotRelax&&!modularSofa&&sofa&&groups.length>1&&<div className="rd-table-model-list">{groups.map(group=><button type="button" key={group}
        aria-pressed={group===option.group} onClick={()=>selectOption(model.options.find(variant=>variant.group===group)!)}>{t(group)}</button>)}</div>}
       {!isFoxTrotRelax&&!modularSofa&&sofa&&versions.length>1&&<div className="rd-cabinet-finish-field rd-calia-field rd-calia-sectional-version"><span>{t("Версия")}</span>
        <CabinetSelect label={t("Версия")} value={option.id} options={versions.map(variant=>({value:variant.id,label:variant.label}))}
         onChange={id=>selectOption(versions.find(variant=>variant.id===id)!)}/></div>}
       {!sofa&&model.options.length>1?<div className="rd-table-model-list">{model.options.map(variant=><button type="button" key={variant.id}
        aria-pressed={variant.id===option.id} onClick={()=>selectOption(variant)}>{t(variant.label)}</button>)}</div>:null}
       {baseFinish&&baseOptions.length>1&&<CaliaBaseFinishPicker current={baseFinish} options={baseOptions} onSelect={id=>{
        if(id!==baseFinish.id){setDraft(current=>({...current,baseFinishId:id}));setSaved(false);}
       }}/>}
       {!modularSofa&&sizeLabel&&<p>{t(sizeLabel)}</p>}
       {technical&&<a className="rd-calia-link" href={technical} target="_blank" rel="noreferrer">{t("Технический паспорт ↗")}</a>}
      </>:currentUpholstery?<>
       {fabricModule?.fabricId&&<button type="button" className="rd-calia-use-default-fabric"
        onClick={()=>changeModuleFabric(fabricModule.id)}>{t("Использовать общую обивку")}</button>}
       <CaliaUpholstery key={fabricModule?.id??option.id} current={currentUpholstery} removable={option.removable} allowed={allowed} onSelect={changeFabric}/>
      </>
       :<p>{t("Совместимые обивки уточняются у фабрики.")}</p>}
     </section>}
    </div>
   </aside>
   <div className="rd-cabinet-viewport">
    <FurnitureViewTools product={sofa?'диван':'кресло'} showDimensions={showDimensions} canMeasure={ready}
     onMeasure={()=>setShowDimensions(value=>!value)} selected={!!favorite}
     canFavorite={!!specification.items&&!specification.busy&&(!!favorite||ready&&!pending&&!failed)}
     onFavorite={()=>void specification.toggle(favorite,prepareSpecification)} count={specification.items?.length||0}/>
    {showDimensions&&<div className="rd-calia-measurements" tabIndex={0} role="region" aria-label={sofa?t('Размеры дивана'):t('Размеры кресла')}>
     <table><caption>{t("Размеры")}</caption><tbody>
      {Object.entries({Ширина:size.width,Глубина:size.depth,Высота:size.height,...(!modularSofa?option.seatSize:{}),
       ...(open&&option.openWidth&&option.openWidth!==size.width?{'Ширина в разложенном положении':option.openWidth}:{}),
       ...(hasOpenRecliner&&option.openDepth?{[sofa?'Глубина в разложенном положении':'Глубина с открытым реклайнером']:option.openDepth}:{})}).map(([label,value])=>value?
       <tr key={label}><th scope="row">{t(label)}</th><td>{value}{t(" мм")}</td></tr>:null)}
     </tbody></table>
    </div>}
    {modularSofa&&draft.composition.length===0&&<p className="rd-calia-loading">{t("Выберите первый модуль ")}{modularSofa.label}</p>}
    {(!modularSofa||draft.composition.length>0)&&<CaliaScene shape="puella-armchair" chair={chair} width={(open?option.openWidth??size.width:size.width)/10} mirrored={!!option.mirrored} fabric={fabric} baseFinish={baseFinish} measurements={false}
     assembly={modularSofa&&composition?{sofa:modularSofa,layout:composition,selected:moduleSelection?.source==='scene'?moduleSelection.id:undefined,
      onSelect:id=>selectModule(id?{id,source:'scene'}:undefined),
      onPlace:(id,target)=>changeAssembly(moveModularSofaModule(composition,id,target),false),
     }:undefined}
     moduleFabrics={moduleFabrics} onModuleRemove={removeModularSofaModule} onModuleUpholstery={id=>{
      setFabricModuleId(id);
      setPanel('fabric');
     }}
     onChairToggle={hasMotion&&!independentRecliners&&!modularSofa?toggleRecliner:option.swivel?turnChair:undefined}
     onReclinerToggle={independentRecliners?toggleReclinerSide:undefined}
     swivelAngle={option.swivel?swivelAngle:undefined} onReady={setReady} onError={setAssetError} onPreviewReady={setPreviewReady} capture={capture}/>}
    {!ready&&(!modularSofa||draft.composition.length>0)&&<p className={'rd-calia-loading'+(previewReady?' rd-calia-loading--details':'')} role={assetError?'alert':'status'}>{t(assetError||(previewReady?'Загружаем детали и обивку…':'Загружаем 3D-модель…'))}</p>}
    <CabinetPriceFooter price={modularSofa&&!draft.composition.length?null:price} rate={rate} opening={opening} disabled={!ready||((!!modularSofa||relaxRecliner)&&(pending||failed))}
     onOrder={()=>void orderChair()}/>
   </div>
  </div>
  {order&&<CabinetOrder product={order.product} photo={order.photo} onClose={()=>setOrder(null)}/>}
 </dialog>;
}
