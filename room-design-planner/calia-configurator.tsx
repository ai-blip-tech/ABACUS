import {useFurnitureLanguage} from './furniture-language';
import {useEffect,useMemo,useRef,useState} from 'react';
import {CALIA_PRODUCTS,CALIA_VARIANTS} from '../public/calia-configurator/calia-assets.mjs';
import {caliaSofaArticle,caliaSofaConfigurations,caliaSofaGroups,taylorReclinerDepthMm,taylorSlideTravelMm,type CaliaSofaConfiguration,
 type CaliaSofaGroup} from '../lib/calia-sofa-configurations';
import {caliaArmchair} from '../lib/calia-armchairs';
import {caliaFactorySofa} from '../lib/calia-factory-sofas';
import {CaliaFactoryModelConfigurator} from './calia-model-configurator';
import {CaliaModels} from './calia-models';
import {CaliaScene,type CaliaShape} from './calia-configurator-scene';
import {taylorSeatSides,type TaylorSeatSide} from './calia-taylor-sliding-seat-mesh';
import {caliaSofaMeasurements} from './calia-sofa-measurements';
import {CabinetFavorites} from './cabinet-favorites';
import {CabinetOrder} from './cabinet-order';
import type {CabinetOrderProduct} from '../lib/cabinet-order';
import type {CaptureCabinet} from './cabinet-photo';
import {CabinetPriceFooter} from './cabinet-price-footer';
import {CaliaBaseFinishPicker} from './calia-base-finish-picker';
import {useCaliaQuote} from './use-calia-quote';
import {CabinetSelect} from './cabinet-select';
import {catalogSpecificationScope,type CabinetSpecification} from './cabinet-specification';
import {FurnitureViewTools} from './cabinet-specification-controls';
import {FurnitureConfiguratorHeader} from './furniture-configurator-header';
import {readFurnitureDraft,rememberFurnitureModel,useFurnitureDraftAutosave,writeFurnitureDraft} from './furniture-configurator-draft';
import {useFurnitureSpecification} from './use-furniture-specification';
import {CaliaUpholstery,caliaUpholsterySample} from './calia-upholstery-picker';
import {elisirDefaultMetalFinish,puellaDefaultMetalFinish,resolveCaliaMetalFinish,specialMetalFinishes,standardMetalFinishes,
 type CaliaMetalFinish} from './calia-metal-finishes';
import './cabinet-configurator.css';
import './table-configurator.css';
import './calia-configurator.css';

type ProductType='sofa'|'armchair';
type Draft={
 shape:CaliaShape;width:number;fabric:string;mirrored:boolean;removable:boolean;sofaOption?:string;baseFinish?:CaliaMetalFinish['id'];
 extendedSeats?:Record<TaylorSeatSide,boolean>;
};
const defaultShape={sofa:'straight',armchair:'puella-armchair'} as const;
const technical={
 taylor:'https://www.caliaitalia.com/wp-content/uploads/2025/02/TAYLOR_SCHEDA_EN.pdf',
 elisir:'https://www.caliaitalia.com/wp-content/uploads/2025/02/ELISIR_SCHEDA_EN.pdf',
 puella:'https://www.caliaitalia.com/wp-content/uploads/2025/02/PUELLA_SCHEDA_EN.pdf',
};
const closedSeats={left:false,right:false};
const seatNames={left:'Левое сиденье',right:'Правое сиденье'};
const panels=[['models','Модели'],['shape','Комплектация'],['fabric','Обивка']] as const;

function readDraft(type:ProductType,key:string,modelId?:string,legacy?:Draft):Draft{
 const nativeSofa=modelId==='taylor'||modelId==='elisir'?modelId:undefined;
 const shape=type==='sofa'&&nativeSofa?CALIA_PRODUCTS[nativeSofa].variants[0] as CaliaShape:defaultShape[type];
 const fallback:Draft={shape,width:CALIA_VARIANTS[shape].defaultWidth,fabric:'beige',mirrored:false,removable:false};
 try{
  const saved=readFurnitureDraft<Draft>(key)??legacy;
  if(!saved||!Object.hasOwn(CALIA_VARIANTS,saved.shape))return fallback;
  const variant=CALIA_VARIANTS[saved.shape];
  if(CALIA_PRODUCTS[variant.product].kind!==type||!variant.widths.includes(saved.width)||
     (type==='sofa'&&nativeSofa&&variant.product!==nativeSofa))return fallback;
  const removable=variant.product!=='taylor'&&!!saved.removable;
  const fabric=caliaUpholsterySample(saved.fabric,removable)?.id??fallback.fabric;
  return {...saved,fabric,removable,mirrored:!!saved.mirrored&&saved.shape.includes('corner')};
 }catch{return fallback;}
}

export function CaliaConfigurator({initialType,initialModelId}:{initialType:ProductType;initialModelId?:string}){
 const [modelId,setModelId]=useState(()=>{
  if(initialType==='armchair')return initialModelId&&caliaArmchair(initialModelId)?initialModelId:'puella';
  if(initialModelId&&(initialModelId==='taylor'||initialModelId==='elisir'||caliaFactorySofa(initialModelId)))return initialModelId;
  const previous=readDraft(initialType,'roomdesign:calia:'+initialType);
  return CALIA_VARIANTS[previous.shape].product;
 });
 const factoryModel=initialType==='armchair'?caliaArmchair(modelId):caliaFactorySofa(modelId);
 function selectModel(id:string){
  rememberFurnitureModel(initialType,id);
  setModelId(id);
 }
 if(factoryModel&&factoryModel.id!=='puella')return <CaliaFactoryModelConfigurator key={factoryModel.id}
  type={initialType} model={factoryModel} onSelect={selectModel}/>;
 return <CaliaExistingConfigurator key={modelId} initialType={initialType} initialModelId={modelId} onSelectModel={selectModel}/>;
}

function CaliaExistingConfigurator({initialType,initialModelId,onSelectModel}:{
 initialType:ProductType;initialModelId:string;onSelectModel:(id:string)=>void;
}){
 const {t}=useFurnitureLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const capture=useRef<CaptureCabinet|null>(null);
 const type=initialType;
 const legacyKey='roomdesign:calia:'+type;
 const storageKey=legacyKey+':'+initialModelId;
 const [draft,setDraft]=useState(()=>readDraft(initialType,storageKey,initialModelId,readFurnitureDraft<Draft>(legacyKey)));
 const [panel,setPanel]=useState<typeof panels[number][0]>('models');
 const [saved,setSaved]=useState(false);
 const [extendedSeats,setExtendedSeats]=useState(()=>({
  left:draft.extendedSeats?.left===true,right:draft.extendedSeats?.right===true,
 }));
 const [swivelAngle,setSwivelAngle]=useState(0);
 const [ready,setReady]=useState(false);
 const [assetError,setAssetError]=useState('');
 const [error,setError]=useState('');
 const draftSnapshot=useMemo(()=>({...draft,extendedSeats}),[draft,extendedSeats]);
 useFurnitureDraftAutosave(draftSnapshot,persistDraft,()=>setError('Не удалось сохранить комплектацию.'));
 const [showDimensions,setShowDimensions]=useState(false);
 const [opening,setOpening]=useState(false);
 const [order,setOrder]=useState<{product:CabinetOrderProduct;photo:Blob}|null>(null);
 const variant=CALIA_VARIANTS[draft.shape];
 const product=variant.product as keyof typeof CALIA_PRODUCTS;
 const family=CALIA_PRODUCTS[product];
 const puella=product==='puella';
 const swivel=draft.shape==='puella-swivel';
 const sofaModel=product==='puella'?undefined:product;
 const sofaChoices=sofaModel?caliaSofaConfigurations[sofaModel]:[];
 const sofaOption=sofaChoices.find(option=>option.id===draft.sofaOption&&option.shape===draft.shape)
  ??sofaChoices.find(option=>option.shape===draft.shape&&option.width===draft.width)
  ??sofaChoices.find(option=>option.shape===draft.shape&&option.width===variant.defaultWidth);
 const width=sofaOption?.width??draft.width;
 const slidingSofa=product==='taylor'&&sofaOption?.group==='motion';
 const listedReclinerSide=product==='taylor'?sofaOption?.reclinerSide:undefined;
 const recliningSide=draft.mirrored&&(listedReclinerSide==='left'||listedReclinerSide==='right')
  ?(listedReclinerSide==='left'?'right':'left'):listedReclinerSide;
 const interactiveKind=slidingSofa?'slide':recliningSide?'recline':undefined;
 const activeSides=taylorSeatSides.filter(side=>slidingSofa||recliningSide==='both'||recliningSide===side);
 const defaultBaseFinish=product==='elisir'?elisirDefaultMetalFinish:puellaDefaultMetalFinish;
 const baseFinish=product==='taylor'?undefined:resolveCaliaMetalFinish(draft.baseFinish,defaultBaseFinish,!swivel);
 const fabric=caliaUpholsterySample(draft.fabric,draft.removable)??caliaUpholsterySample('beige',draft.removable)!;
 const leather=fabric.kind==='leather';
 const corner=!!sofaOption?.mirroredModules;
 const article=sofaModel&&sofaOption
  ?caliaSofaArticle(sofaModel,sofaOption,draft.removable,draft.mirrored).join(' + ')
  :`${draft.removable?'F2300':'F2299'}-${swivel?'143':'100'}`;
 const category=fabric.category;
 const quoteQuery=sofaOption
  ?new URLSearchParams({configuration:sofaOption.id,category,cover:draft.removable?'removable':'fixed',
    side:draft.mirrored?'mirror':'original'}).toString()
  :`variant=${article.toLowerCase()}-${category.toLowerCase()}`;
 const quoteKey=!baseFinish?.onRequest?`${product}?${quoteQuery}`:'';
 const quoteSummary=baseFinish?.onRequest?`Фабрика уточнит доступность отделки и стоимость ${puella?'кресла':'дивана'}.`
  :'Цена выбранной комплектации уточняется.';
 const {display:price,pending,failed,priceLabel,rublePriceLabel,priceInCents,rate}=useCaliaQuote(quoteKey,quoteSummary);
 const size={width:width*10,depth:variant.depth*10,height:product==='elisir'?710:variant.height*10};
 const dimensions:[number,number,number]=[width/100,variant.height/100,variant.depth/100];
 const sizeLabel=`${size.width} × ${size.depth} × ${size.height} мм`;
 const finish=[`${leather?'Кожа':'Ткань'} ${[fabric.collection,fabric.code].filter(Boolean).join(' ')}`,
  fabric.label,category].filter(Boolean).join(' · ');
 const sideLabel=corner?(draft.mirrored?'угол слева':'угол справа'):'';
 const configuration=[sofaOption?caliaSofaGroups[sofaOption.group]:variant.label,sofaOption?.mechanism,
  sideLabel,draft.removable?'съёмная обивка':''].filter(Boolean).join(' · ');
 const groupOptions=Array.from(new Set(sofaChoices.map(option=>option.group)));
 const sameGroup=sofaChoices.filter(option=>option.group===sofaOption?.group);
 const sectional=sofaOption?.group==='sectional';
 const versions=sectional
  ?sameGroup.slice().sort((a,b)=>a.width-b.width).map(option=>({
   value:option.id,label:[`${option.width*10} мм`,option.mechanism].filter(Boolean).join(' · '),
  }))
  :Array.from(new Set(sameGroup.map(option=>option.width))).sort((a,b)=>a-b)
   .map(versionWidth=>({value:String(versionWidth),label:`${versionWidth*10} мм`}));
 const sameWidth=sameGroup.filter(option=>option.width===width);
 const measurements=showDimensions&&sofaModel&&sofaOption
  ?caliaSofaMeasurements(sofaModel,sofaOption,size,draft.mirrored):undefined;
 const productTechnical=product==='elisir'&&draft.removable
  ?'https://www.caliaitalia.com/wp-content/uploads/import/SUPERIOR/DIVANI/ELISIR/DOWNLOADS/TECHNICAL/ELISIR_SCHEDA_SFOD_EN.PDF'
  :technical[product];
 const title=`${type==='sofa'?'Диван':'Кресло'} ${family.label} · Calia Italia`;
 const fingerprint=JSON.stringify(['calia',draft.shape,width,draft.mirrored,draft.fabric,draft.removable,
  ...(sofaOption?[sofaOption.id]:[]),...(baseFinish&&baseFinish.id!==defaultBaseFinish?[baseFinish.id]:[])]);
 const specification=useFurnitureSpecification(catalogSpecificationScope,null,null,setError);
 const favorite=specification.items?.find(item=>item.fingerprint===fingerprint);

 useEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>element?.close();
 },[]);

 function update(change:Partial<Draft>){
  const nextOption=sofaChoices.find(option=>option.id===change.sofaOption);
  const nextInteractiveKind=nextOption?.group==='motion'?'slide':nextOption?.reclinerSide?'recline':undefined;
  if((change.shape!==undefined&&change.shape!==draft.shape)
   ||(change.width!==undefined&&change.width!==width)
   ||(change.sofaOption!==undefined&&nextInteractiveKind!==interactiveKind)
   ||(change.mirrored!==undefined&&change.mirrored!==draft.mirrored)
   ||(change.fabric!==undefined&&change.fabric!==draft.fabric)){
   setReady(false);
   setAssetError('');
  }
  setDraft(current=>({...current,...change}));
  setSaved(false);
  setError('');
 }
 function changeShape(shape:CaliaShape){
  if(shape===draft.shape)return;
  setSwivelAngle(0);
  setExtendedSeats(closedSeats);
  const next=CALIA_VARIANTS[shape];
  update({shape,width:next.defaultWidth,mirrored:false,sofaOption:undefined,
   removable:next.product==='taylor'?false:draft.removable,
   baseFinish:next.product!==product?undefined:puella
    ?resolveCaliaMetalFinish(draft.baseFinish,puellaDefaultMetalFinish,shape!=='puella-swivel').id
    :draft.baseFinish});
 }
 function selectSofaOption(option:CaliaSofaConfiguration){
  if(option.id===sofaOption?.id)return;
  setExtendedSeats(closedSeats);
  update({shape:option.shape,width:option.width,sofaOption:option.id,
   mirrored:!!option.mirroredModules&&draft.mirrored&&corner});
 }
 function selectSofaGroup(group:CaliaSofaGroup){
  const choices=sofaChoices.filter(option=>option.group===group);
  const preferred=choices.find(option=>option.width===CALIA_VARIANTS[option.shape].defaultWidth)??choices[0];
  if(preferred&&group!==sofaOption?.group)selectSofaOption(preferred);
 }
 function selectSofaVersion(value:string){
  if(sectional){
   const selected=sameGroup.find(option=>option.id===value);
   if(selected)selectSofaOption(selected);
   return;
  }
  const choices=sameGroup.filter(option=>option.width===Number(value));
  const choice=choices.find(option=>option.mechanism===sofaOption?.mechanism)??choices[0];
  if(choice)selectSofaOption(choice);
 }
 function turnChair(){
  if(ready&&swivel)setSwivelAngle(angle=>angle+Math.PI/2);
 }
 function toggleSeat(side:TaylorSeatSide){
  setExtendedSeats(current=>({...current,[side]:!current[side]}));
 }
 function changeProductType(value:string){
  if(value!==type)window.top?.location.assign(`/catalog/configurator/calia-italia${value==='armchair'?'?type=armchair':''}`);
 }
 function persistDraft(value:Draft){writeFurnitureDraft(storageKey,value);}
 function save(){
  try{persistDraft(draftSnapshot);setSaved(true);}
  catch{setError('Не удалось сохранить комплектацию.');}
 }
 async function photograph(){
  if(!capture.current||!ready)throw Error('Дождитесь загрузки 3D-модели.');
  return capture.current(dimensions,1);
 }
 async function openOrder(){
  setOpening(true);
  try{
   const {view}=await photograph();
   const orderFinish=baseFinish?`${finish} · Опора — ${baseFinish.label}`:finish;
   setOrder({photo:view,product:{name:title,dimensions:sizeLabel,finish:orderFinish,article:article??undefined,
    articleLabel:'Артикул Calia Italia',construction:sofaModel?`${configuration} · ${article}`:configuration,price:priceLabel}});
  }catch(cause){setError(cause instanceof Error?cause.message:'Не удалось открыть форму заказа.');}
  finally{setOpening(false);}
 }
 async function prepareSpecification():Promise<CabinetSpecification>{
  const finishes=[{surface:'Обивка',material:finish}];
  if(baseFinish)finishes.push({surface:'Опора',material:baseFinish.label});
  return {scope:catalogSpecificationScope,fingerprint,createdAt:Date.now(),name:title,factory:'calia-italia',size,price:rublePriceLabel,priceInCents,
   modules:[{article:article??family.label,type:configuration,size,finishes}],
   photos:await photograph()};
 }


 return <dialog ref={dialog} className="rd-furniture-surface-editor rd-cabinet-editor rd-calia-editor rd-table-editor"
  aria-label={t('Конфигуратор мебели Calia Italia')} onCancel={event=>event.preventDefault()}>
  <FurnitureConfiguratorHeader factory="calia-italia" productType={type} onProductTypeChange={changeProductType}
   saveAction={<button type="button" disabled={!ready} onClick={save}>{t(saved?'Сохранено':'Сохранить')}</button>}
   inMyRoom={{ready,capture:async()=>({
    name:title,image:(await photograph()).view,
    size:activeSides.some(side=>extendedSeats[side])
     ?{...size,depth:slidingSofa?size.depth+taylorSlideTravelMm:taylorReclinerDepthMm}:size,
    description:[configuration,finish,baseFinish?.label].filter(Boolean).join(' · '),
   })}}>
   <button type="button" onClick={()=>window.top?.location.assign('/catalog/brands/calia-italia')}>{t('Назад в каталог')}</button>
   <CabinetFavorites items={specification.items} rate={null} busy={specification.busy} onRemove={specification.remove} printCount={specification.savedProposalCount} onPrint={()=>void specification.print()}/>
  </FurnitureConfiguratorHeader>
  <div className="rd-cabinet-workspace">
   <aside className="rd-cabinet-sidebar">
    <nav className="rd-cabinet-tabs" aria-label={t('Настройки Calia Italia')}>
     {panels.map(([id,label])=><button type="button" key={id} aria-pressed={id===panel} onClick={()=>setPanel(id)}>{t(label)}</button>)}
    </nav>
    <div className="rd-cabinet-panel rd-calia-panel">
     {error&&<p role="alert">{t(error)}</p>}
     {panel==='models'?<section>
      <h3>{t(type==='sofa'?'Диваны':'Кресла')}</h3>
      <CaliaModels type={type} selected={product} onSelect={id=>{
       if(id!==product)onSelectModel(id);
      }}/>
     </section>:<section>
      <p className="rd-cabinet-model-code">{family.label}</p>
      <h3>{t(panel==='shape'?'Комплектация':'Обивка')}</h3>
      {panel==='shape'?<>
       {sofaOption?<div className="rd-table-model-list">{groupOptions.map(group=><button type="button"
        key={group} aria-pressed={sofaOption.group===group} onClick={()=>selectSofaGroup(group)}>
        {t(caliaSofaGroups[group])}
       </button>)}</div>
       :<div className="rd-table-model-list">{family.variants.map(id=><button type="button" key={id}
        aria-pressed={draft.shape===id} onClick={()=>changeShape(id as CaliaShape)}>
        {t(CALIA_VARIANTS[id as CaliaShape].label)}
       </button>)}</div>}
       {baseFinish&&<CaliaBaseFinishPicker current={baseFinish} options={swivel?standardMetalFinishes:[...standardMetalFinishes,...specialMetalFinishes]}
        onSelect={id=>{if(id!==baseFinish.id)update({baseFinish:resolveCaliaMetalFinish(id,defaultBaseFinish,!swivel).id});}}/>}
       {sofaOption&&<div className={`rd-cabinet-finish-field rd-calia-field${sectional?' rd-calia-sectional-version':''}`}>
        <span>{t('Версия')}</span><CabinetSelect label="Версия" value={sectional?sofaOption.id:String(width)}
         options={versions} onChange={selectSofaVersion}/>
       </div>}
       {sofaOption?.group==='recliner'&&sameWidth.length>1&&<div className="rd-cabinet-finish-field rd-calia-field">
        <span>{t('Реклайнер')}</span><CabinetSelect label="Реклайнер" value={sofaOption.id}
         options={sameWidth.map(option=>({value:option.id,label:option.mechanism??''}))}
         onChange={id=>{const option=sameWidth.find(candidate=>candidate.id===id);if(option)selectSofaOption(option);}}/>
       </div>}
       {interactiveKind&&<div className="rd-calia-seat-motion">
        <p>{t(slidingSofa?'Нажмите на сиденье в 3D, чтобы выдвинуть или задвинуть его.'
         :'Нажмите на сиденье в 3D, чтобы открыть или закрыть реклайнер.')}</p>
        <div className="rd-table-model-list" role="group"
         aria-label={t(slidingSofa?'Управление функцией Motion':'Реклайнеры Taylor')}>
         {activeSides.map(side=><button type="button" key={side} disabled={!ready}
          aria-pressed={extendedSeats[side]} onClick={()=>toggleSeat(side)}>{t(seatNames[side])}</button>)}
        </div>
       </div>}
       {corner&&<div className="rd-cabinet-finish-field rd-calia-field">
        <span>{t('Сторона угла')}</span><CabinetSelect label="Сторона угла" value={draft.mirrored?'mirror':'original'}
         options={[{value:'original',label:'Справа'},{value:'mirror',label:'Слева'}]}
         onChange={value=>{
          const mirrored=value==='mirror';
          if(mirrored===draft.mirrored)return;
          setExtendedSeats(closedSeats);
          update({mirrored});
         }}/>
       </div>}
       <p>{t(sizeLabel)}</p>
       {puella&&<p>{t('Артикул')} {article}</p>}
       <a className="rd-calia-link" href={productTechnical} target="_blank" rel="noreferrer">{t('Технический паспорт ↗')}</a>
      </>:<>
       {product!=='taylor'&&<div className="rd-cabinet-finish-field rd-calia-field">
        <span>{t('Чехол')}</span><CabinetSelect label="Чехол" value={draft.removable?'removable':'standard'}
         options={[{value:'standard',label:'Стандартная обивка'},{value:'removable',label:'Съёмная обивка'}]}
         onChange={value=>{
          const removable=value==='removable';
          const selected=caliaUpholsterySample(fabric.id,removable)?.id??'beige';
          update(selected===draft.fabric?{removable}:{removable,fabric:selected});
         }}/>
       </div>}
       <CaliaUpholstery key={String(draft.removable)} current={fabric} removable={draft.removable}
        onSelect={id=>{if(id!==draft.fabric&&caliaUpholsterySample(id,draft.removable))update({fabric:id});}}/>
      </>}
     </section>}
    </div>
   </aside>
   <div className="rd-cabinet-viewport">
    <FurnitureViewTools product={type==='sofa'?'диван':'кресло'} showDimensions={showDimensions} canMeasure={ready}
     onMeasure={()=>setShowDimensions(value=>!value)} selected={!!favorite}
     canFavorite={!!specification.items&&!specification.busy&&(!!favorite||ready&&!pending&&!failed)}
     onFavorite={()=>void specification.toggle(favorite,prepareSpecification)} count={specification.items?.length||0}>
     {puella&&showDimensions&&<p>{t(sizeLabel)}</p>}
    </FurnitureViewTools>
    {measurements&&<div className="rd-calia-measurements" tabIndex={0} role="region" aria-label={t('Размеры дивана')}>
     <table>
      <caption>{t('Размеры')}</caption>
      <tbody>{measurements.map(({label,value})=><tr key={label}><th scope="row">{t(label)}</th><td>{t(value)}</td></tr>)}</tbody>
     </table>
     <small>{t('≈ по 3D-модели')}</small>
    </div>}
    <CaliaScene shape={draft.shape} width={width} mirrored={draft.mirrored} fabric={fabric} baseFinish={baseFinish} measurements={puella&&showDimensions}
     onChairToggle={swivel?turnChair:undefined} swivelAngle={swivel?swivelAngle:undefined}
     seatMotion={interactiveKind?{
      kind:interactiveKind,activeSides,extended:extendedSeats,onToggle:toggleSeat,
      openDepth:(slidingSofa?size.depth+taylorSlideTravelMm:taylorReclinerDepthMm)/1000,
     }:undefined}
     onReady={setReady} onError={setAssetError} capture={capture}/>
    {!ready&&<p className="rd-calia-loading" role={assetError?'alert':'status'}>{t(assetError||'Загружаем 3D-модель…')}</p>}
    <CabinetPriceFooter price={price} rate={rate} opening={opening} disabled={!ready}
     onOrder={()=>void openOrder()}/>
   </div>
  </div>
  {order&&<CabinetOrder product={order.product} photo={order.photo} onClose={()=>setOrder(null)}/>}
 </dialog>;
}
