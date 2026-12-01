import {useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {ContactShadows,Environment,Lightformer,OrbitControls} from '@react-three/drei';
import {Box3,DoubleSide,Group,Mesh,MeshPhysicalMaterial,PerspectiveCamera,SRGBColorSpace,Texture,TextureLoader,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {tableConfiguratorKinds,type TableConfiguratorKind} from '../lib/planning-plan/table-configurator-kinds';
import {cabinetConfiguratorOptions,furnitureConfiguratorOptions} from '../lib/planning-plan/cabinet-configurator-kinds';
import {CabinetSelect} from './cabinet-select';
import {cabinetCatalog,type CabinetCatalog,type CabinetSample} from './modular-cabinets';
import {cabinetTexturedMetalFinishes,DEFAULT_CABINET_METAL} from './cabinet-metal-finishes.mjs';
import {glassCabinetArticle} from './cabinet-front-finishes.mjs';
import {CabinetOrder} from './cabinet-order';
import type {CabinetOrderProduct} from '../lib/cabinet-order';
import {CabinetPhoto,type CaptureCabinet} from './cabinet-photo';
import {CabinetPriceFooter} from './cabinet-price-footer';
import {CabinetDimensions} from './cabinet-dimensions';
import {CabinetFavorites} from './cabinet-favorites';
import {FurnitureProposalButton,FurnitureViewTools} from './cabinet-specification-controls';
import {catalogSpecificationScope,type CabinetSpecification} from './cabinet-specification';
import {useFurnitureSpecification} from './use-furniture-specification';
import {cabinetEuro,cabinetRubles,useCabinetEuroRate} from './cabinet-currency';
import {tableMetalMaterial} from './table-metal-finish';
import {mushroomTable,oklahomaHeightMm,oklahomaVariants,tableRetailPrice,type TableModel} from './table-pricing';
import {tableSpecificationDetails} from './table-specification';
import {crescendDepthMm,crescendOutline,crescendShapes,crescendSlab,crescendWidth,type CrescendShape} from './crescend-tabletop';
import './table-configurator.css';

const tables={
 dining_table:[{id:'crescend',name:'Crescend Dining Table'},{id:'monaco',name:'Monaco Dining Table'}],
 coffee_table:[{id:'mushroom',name:'Mushroom Side Table'},{id:'oklahoma',name:'Oklahoma Coffee Table'},{id:'neo',name:'Neo Side Table'}],
} satisfies Record<TableConfiguratorKind,{id:TableModel;name:string}[]>;
const panels=[['models','Модели'],['top','Столешница'],['support','Опора']] as const;
type Panel=typeof panels[number][0];
type Draft={model:TableModel;top:'ceramic'|'glass';ceramic:string;glass:string;glassFinish:'gloss'|'matte';metal:string;
 monacoDiameterMm:number;oklahomaDiameterMm:number;crescendWidthMm:number;crescendShape:CrescendShape};
const monacoDiameter={min:1000,max:1500,step:100,original:1200};
const oklahomaDiameterOptions=oklahomaVariants.map(({diameterMm,article})=>({value:String(diameterMm),label:`${diameterMm} мм · ${article}`}));
const oklahomaMaxDiameterMm=Math.max(...oklahomaVariants.map(({diameterMm})=>diameterMm));
const texturedMetalIds=new Set(cabinetTexturedMetalFinishes.map(([id])=>id));
const crescendMountingPlateInsetMeters=.1;
const defaultDraft:Omit<Draft,'model'>={top:'ceramic',ceramic:'ceramic-0',glass:'WHT',glassFinish:'gloss',metal:DEFAULT_CABINET_METAL,
 monacoDiameterMm:monacoDiameter.original,oklahomaDiameterMm:900,crescendWidthMm:crescendWidth.original,crescendShape:'SR'};
const assetUrl=(name:string)=>new URL((import.meta.env?.BASE_URL||'/')+'tables/'+name,location.origin).href;
const models=new Map<string,Promise<Group>>();
const textures=new Map<string,Promise<Texture>>();

function savedSize(value:unknown,{min,max,step,original}:typeof monacoDiameter){
 return typeof value==='number'&&Number.isInteger(value)&&value>=min&&value<=max&&(value-min)%step===0?value:original;
}

function readDraft(kind:TableConfiguratorKind,key:string):Draft{
 const fallback={...defaultDraft,model:tables[kind][0].id};
 try{
  const draft=JSON.parse(localStorage.getItem(key)||'null');
  if(!draft||!tables[kind].some(table=>table.id===draft.model))return fallback;
  return {...fallback,...draft,top:draft.top==='glass'?'glass':'ceramic',glassFinish:draft.glassFinish==='matte'?'matte':'gloss',
   monacoDiameterMm:draft.monacoDiameterMm===900?monacoDiameter.min:savedSize(draft.monacoDiameterMm,monacoDiameter),
   oklahomaDiameterMm:oklahomaVariants.find(({diameterMm})=>diameterMm===draft.oklahomaDiameterMm)?.diameterMm??defaultDraft.oklahomaDiameterMm,
   crescendWidthMm:savedSize(draft.crescendWidthMm,crescendWidth),
   crescendShape:crescendShapes.some(([code])=>code===draft.crescendShape)?draft.crescendShape:defaultDraft.crescendShape};
 }catch{return fallback;}
}

function loadModel(id:string) {
 const file=id+'.glb'+(id==='crescend'||id==='neo'?'?v=2':'');
 if(!models.has(id))models.set(id,new GLTFLoader().loadAsync(assetUrl(file)).then(gltf=>gltf.scene).catch(error=>{
  models.delete(id);
  throw error;
 }));
 return models.get(id)!;
}

function loadTexture(url:string) {
 if(!textures.has(url))textures.set(url,new TextureLoader().loadAsync(url).then(texture=>{
  texture.colorSpace=SRGBColorSpace;
  texture.flipY=false;
  return texture;
 }).catch(error=>{textures.delete(url);throw error;}));
 return textures.get(url)!;
}

type SlabMap={texture:Texture;widthMm:number;heightMm:number};
type TopSize={widthMm:number;depthMm:number};
function fitSlabMap({texture,widthMm,heightMm}:SlabMap,size:TopSize){
 const u=Math.min(1,size.depthMm/heightMm),v=Math.min(1,size.widthMm/widthMm);
 texture.repeat.set(u,v);
 texture.offset.set((1-u)/2,(1-v)/2);
}

function TableScene({source,bounds,top,metal,gloss,diameterMm,modelId,crescendWidthMm,crescendShape,measurements,onMaterialsReady}:{
 source:Group;bounds:Vector3;top?:CabinetSample;metal?:CabinetSample;gloss:boolean;diameterMm?:number;crescendWidthMm?:number;
 modelId:TableModel;crescendShape?:CrescendShape;measurements?:[number,number,number];onMaterialsReady:(ready:boolean)=>void}){
 const {camera,size}=useThree();
 const model=useMemo(()=>source.clone(true),[source]);
 const isRound=diameterMm!==undefined;
 const isOklahoma=modelId==='oklahoma';
 const isMushroom=modelId==='mushroom';
 const height=isMushroom?mushroomTable.heightMm/1000:isOklahoma?oklahomaHeightMm/1000:bounds.y;
 const isCrescend=crescendShape!==undefined;
 const frameBounds=useMemo(()=>{
  if(isRound){
   const maxDiameter=(isMushroom?mushroomTable.diameterMm:isOklahoma?oklahomaMaxDiameterMm:monacoDiameter.max)/1000;
   return new Vector3(maxDiameter,height,maxDiameter);
  }
  if(isCrescend)return new Vector3(crescendWidth.max/1000,bounds.y,crescendDepthMm/1000);
  return bounds;
 },[bounds,height,isRound,isOklahoma,isMushroom,isCrescend]);
 const scale=1/Math.max(bounds.x,bounds.y,bounds.z);
 const focus=height*scale/2;
 const topSize=useRef<TopSize>({widthMm:bounds.x*1000,depthMm:bounds.z*1000});
 const slabMap=useRef<SlabMap|null>(null);
 const crescendParts=useMemo(()=>{
  if(!isCrescend)return;
  let slab:Mesh|undefined;
  model.traverse(part=>{
   if(part instanceof Mesh&&part.userData.tableSurface==='top')slab=part;
  });
  if(!slab)return;
  const slabBounds=new Box3().setFromObject(slab,true);
  return {slab,bottom:slabBounds.min.y,thickness:slabBounds.max.y-slabBounds.min.y};
 },[model,isCrescend]);
 useLayoutEffect(()=>{
  if(!isCrescend)return;
  model.traverse(part=>{
   if(!(part instanceof Mesh)||!part.userData.tableMountingPlate)return;
   part.geometry.computeBoundingBox();
   const bounds=part.geometry.boundingBox!.getSize(new Vector3());
   const reduction=2*crescendMountingPlateInsetMeters;
   if(bounds.x>reduction&&bounds.z>reduction){
    part.scale.set(1-reduction/bounds.x,1,1-reduction/bounds.z);
   }
  });
 },[model,isCrescend]);
 useLayoutEffect(()=>{
  let replacement:ReturnType<typeof crescendSlab>|undefined;
  if(diameterMm!==undefined){
   if(isOklahoma||isMushroom){
    const diameter=diameterMm/1000;
    model.scale.set(diameter/bounds.x,height/bounds.y,diameter/bounds.z);
   }else{
    const factor=diameterMm/monacoDiameter.original;
    model.traverse(part=>{
     if(part instanceof Mesh&&part.userData.tableSurface==='top')part.scale.set(factor,1,factor);
    });
   }
   topSize.current={widthMm:diameterMm,depthMm:diameterMm};
  }else if(crescendParts&&crescendWidthMm!==undefined&&crescendShape){
   const {slab,bottom,thickness}=crescendParts;
   const outline=crescendOutline(crescendShape,crescendWidthMm);
   replacement=crescendSlab(outline,crescendWidthMm,bottom,thickness);
   slab.geometry=replacement;
   topSize.current={widthMm:crescendWidthMm,depthMm:crescendDepthMm};
  }else{
   topSize.current={widthMm:bounds.x*1000,depthMm:bounds.z*1000};
  }
  if(slabMap.current)fitSlabMap(slabMap.current,topSize.current);
  return()=>replacement?.dispose();
 },[model,bounds,diameterMm,height,isOklahoma,isMushroom,crescendParts,crescendWidthMm,crescendShape]);
 useEffect(()=>{
  if(!(camera instanceof PerspectiveCamera))return;
  const vertical=camera.fov*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*size.width/Math.max(1,size.height));
  const distance=frameBounds.length()*scale*.53/Math.sin(Math.min(vertical,horizontal)/2);
  camera.position.copy(new Vector3(.82,.55,1).normalize().multiplyScalar(distance)).add(new Vector3(0,focus,0));
  camera.lookAt(0,focus,0);
 },[camera,frameBounds,focus,scale,size.width,size.height]);
 const showingMeasurements=!!measurements;
 useEffect(()=>{
  if(!showingMeasurements||!(camera instanceof PerspectiveCamera))return;
  const vertical=camera.fov*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*size.width/Math.max(1,size.height));
  const distance=(frameBounds.length()*scale/2+.22)/Math.sin(Math.min(vertical,horizontal)/2);
  const centre=new Vector3(0,focus,0);
  const direction=camera.position.clone().sub(centre);
  if(direction.length()<distance)camera.position.copy(centre).add(direction.setLength(distance));
 },[camera,frameBounds,focus,scale,showingMeasurements,size.width,size.height]);
 useEffect(()=>{
  let current=true;
  onMaterialsReady(false);
  let mappedTop:Texture|undefined;
  const topMaterial=new MeshPhysicalMaterial({color:'#fff',roughness:gloss?.2:.52,clearcoat:gloss?.75:.05,side:DoubleSide});
  let metalMaterial:MeshPhysicalMaterial|undefined;
  Promise.all([top&&loadTexture(top.image),metal&&loadTexture(metal.image)]).then(([topMap,metalMap])=>{
   if(!current)return;
   if(topMap&&top?.kind==='ceramic'&&top.slabWidthMm&&top.slabHeightMm){
    mappedTop=topMap.clone();
    slabMap.current={texture:mappedTop,widthMm:top.slabWidthMm,heightMm:top.slabHeightMm};
    fitSlabMap(slabMap.current,topSize.current);
    mappedTop.needsUpdate=true;
   }
   topMaterial.map=mappedTop||topMap||null;
   if(metal&&metalMap)metalMaterial=tableMetalMaterial(metal.id,metalMap,isOklahoma||metal.id.endsWith('T'));
   model.traverse(part=>{
    if(!(part instanceof Mesh))return;
    if(part.userData.tableSurface==='top'&&topMap)part.material=topMaterial;
    if(part.userData.tableSurface==='support'&&metalMaterial)part.material=metalMaterial;
   });
   onMaterialsReady(!!topMap&&!!metalMap);
  }).catch(error=>console.warn('Не удалось загрузить материал стола',error));
  return()=>{current=false;slabMap.current=null;topMaterial.dispose();metalMaterial?.dispose();mappedTop?.dispose();};
 },[model,bounds,top,metal,gloss,isOklahoma,onMaterialsReady]);
 return <>
  <group scale={scale}>
   <primitive object={model}/>
   {measurements&&<group name="cabinet-measurements"><CabinetDimensions dimensions={measurements}/></group>}
  </group>
  <ContactShadows key={`${source.uuid}:${diameterMm??crescendWidthMm??0}:${crescendShape??''}`} position={[0,-.002,0]} opacity={.23} scale={2.5} blur={2.4} far={.55} frames={1}/>
  <OrbitControls target={[0,focus,0]} minDistance={.6} maxDistance={6} enablePan={false} maxPolarAngle={Math.PI*.52}/>
 </>;
}

function TabletopShapeIcon({code}:{code:CrescendShape}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const context=canvas.current?.getContext('2d');
  if(!context)return;
  const points=crescendOutline(code,2000).getPoints(24);
  context.clearRect(0,0,104,50);
  context.beginPath();
  points.forEach(({x,y},index)=>{
   if(index===0)context.moveTo(52+x*44,25-y*44);
   else context.lineTo(52+x*44,25-y*44);
  });
  context.closePath();
  context.fillStyle='#d8cfc4';
  context.strokeStyle='#69574d';
  context.lineWidth=1.5;
  context.fill();
  context.stroke();
 },[code]);
 return <canvas ref={canvas} width="104" height="50" aria-hidden="true"/>;
}

export function TableConfigurator({kind}:{kind:TableConfiguratorKind}){
 const dialog=useRef<HTMLDialogElement>(null);
 const capturePhoto=useRef<CaptureCabinet|null>(null);
 const sizeId=useId();
 const storageKey='roomdesign:catalog-table:'+kind;
 const [draft,setDraft]=useState(()=>readDraft(kind,storageKey));
 const [panel,setPanel]=useState<Panel>('models');
 const [catalog,setCatalog]=useState<CabinetCatalog>();
 const [source,setSource]=useState<Group>();
 const [error,setError]=useState('');
 const [assetError,setAssetError]=useState('');
 const [saved,setSaved]=useState(false);
 const [photoReady,setPhotoReady]=useState(false);
 const [materialsReady,setMaterialsReady]=useState(false);
 const [showDimensions,setShowDimensions]=useState(false);
 const [openingOrder,setOpeningOrder]=useState(false);
 const [order,setOrder]=useState<{product:CabinetOrderProduct;photo:Blob}|null>(null);
 const euroRate=useCabinetEuroRate(true);
 const specification=useFurnitureSpecification(catalogSpecificationScope,euroRate,catalog,setError);
 const isOklahoma=draft.model==='oklahoma';
 const isMushroom=draft.model==='mushroom';
 const diameterMm=isMushroom?mushroomTable.diameterMm:isOklahoma?draft.oklahomaDiameterMm:draft.model==='monaco'?draft.monacoDiameterMm:undefined;
 const isCrescend=draft.model==='crescend';
 const widthMm=isCrescend?draft.crescendWidthMm:undefined;
 const sizeValue=diameterMm??widthMm;
 const sizeRange=isCrescend?crescendWidth:monacoDiameter;
 const bounds=useMemo(()=>source&&new Box3().setFromObject(source,true).getSize(new Vector3()),[source]);
 const dimensions:[number,number,number]|undefined=bounds&&[
  sizeValue===undefined?bounds.x:sizeValue/1000,isMushroom?mushroomTable.heightMm/1000:isOklahoma?oklahomaHeightMm/1000:bounds.y,
  diameterMm!==undefined?diameterMm/1000:isCrescend?crescendDepthMm/1000:bounds.z,
 ];
 useEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>element?.close();
 },[]);
 useEffect(()=>{
  let current=true;
  cabinetCatalog().then(data=>{if(current)setCatalog(data);}).catch(()=>{if(current)setError('Не удалось загрузить материалы.');});
  return()=>{current=false;};
 },[]);
 useEffect(()=>{
  let current=true;
  setAssetError('');
  loadModel(draft.model).then(group=>{if(current)setSource(group);}).catch(()=>{if(current)setAssetError('Не удалось загрузить 3D-модель.');});
  return()=>{current=false;};
 },[draft.model]);
 const metalSamples=isOklahoma?catalog?.metalFinishes?.filter(sample=>texturedMetalIds.has(sample.id)):catalog?.metalFinishes;
 const visibleSamples=panel==='support'?metalSamples:catalog?.samples.filter(sample=>sample.kind===draft.top);
 const ceramicGroups=[2,3,4].map(group=>({group,samples:visibleSamples?.filter(sample=>sample.priceGroup===group)||[]}));
 const top=catalog?.samples.find(sample=>sample.id===draft[draft.top])||catalog?.samples.find(sample=>sample.id===defaultDraft[draft.top]);
 const metal=metalSamples?.find(sample=>sample.id===draft.metal)||metalSamples?.find(sample=>sample.id===DEFAULT_CABINET_METAL);
 const glossy=draft.top==='glass'?draft.glassFinish==='gloss':!!top?.label.endsWith('-SHN');
 const selectedTable=tables[kind].find(table=>table.id===draft.model);
 const price=catalog?tableRetailPrice(draft.model,sizeValue,draft.crescendShape,top,draft.glassFinish):undefined;
 const unavailable=!!price&&'reason' in price&&price.unavailable===true;
 const size=dimensions&&{width:Math.round(dimensions[0]*1000),height:Math.round(dimensions[1]*1000),depth:Math.round(dimensions[2]*1000)};
 const details=size&&top&&metal?tableSpecificationDetails(draft.model,size,draft.crescendShape,top,draft.glassFinish,metal,!!price&&'priceInCents' in price):undefined;
 const fingerprint=JSON.stringify(['table',draft.model,sizeValue,isCrescend?draft.crescendShape:null,top?.id,
  draft.top==='glass'?draft.glassFinish:null,metal?.id]);
 const favorite=specification.items?.find(item=>item.fingerprint===fingerprint);
 const photoAvailable=!!dimensions&&photoReady&&materialsReady;
 const priceInCents=price&&'priceInCents' in price?price.priceInCents:undefined;
 const euroPrice=priceInCents!==undefined?cabinetEuro.format(priceInCents/100):price?'Цена по запросу':'';
 async function photograph(){
  if(!capturePhoto.current||!dimensions||!bounds||!photoAvailable)throw Error('Дождитесь загрузки 3D-модели.');
  return capturePhoto.current(dimensions,1/Math.max(bounds.x,bounds.y,bounds.z));
 }
 async function prepareSpecification():Promise<CabinetSpecification>{
  if(unavailable)throw Error('Изготовление невозможно');
  if(!details||!size||!selectedTable)throw Error('Дождитесь загрузки 3D-модели.');
  const photos=await photograph();
  return {
   scope:catalogSpecificationScope,fingerprint,createdAt:Date.now(),name:selectedTable.name,
   size,modules:[],table:details,photos,price:euroPrice,priceInCents,
   priceNote:price&&'reason' in price?price.reason:undefined,
  };
 }
 function update(change:Partial<Draft>){setDraft(value=>({...value,...change}));setSaved(false);}
 function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(draft));setSaved(true);setError('');}
  catch{setError('Не удалось сохранить конфигурацию.');}
 }
 async function openOrder(){
  if(unavailable||openingOrder||!photoAvailable||!size||!details||!selectedTable)return;
  setOpeningOrder(true);
  setError('');
  try{
   const {view}=await photograph();
   const {article,shape,support,factoryCode,finishes}=details;
   setOrder({photo:view,product:{
    name:selectedTable.name,
    dimensions:[size.width,size.depth,size.height].map(value=>value.toLocaleString('ru-RU')).join(' × ')+' мм',
    finish:finishes.map(({material,article})=>[material,article].filter(Boolean).join(' · ')).join(' / '),
    article:factoryCode||article||support?.article,articleLabel:factoryCode?'Код комплектации Sonorous':article?'Артикул модели':'Артикул опоры',
    construction:[
     article&&`артикул модели ${article}`,
     shape?`Столешница ${shape.code} · ${shape.label}`:'Журнальный стол',
     support&&`опора ${support.name} (${support.article})`,
     factoryCode&&`код комплектации Sonorous ${factoryCode}`,
    ].filter(Boolean).join(' · '),
    price:cabinetRubles(priceInCents,euroRate)||euroPrice,
   }});
  }catch(cause){
   setError(cause instanceof Error?cause.message:'Не удалось открыть форму заказа.');
  }finally{
   setOpeningOrder(false);
  }
 }
 const renderSample=(sample:CabinetSample)=><button key={sample.id} type="button" aria-pressed={sample.id===(panel==='top'?top?.id:metal?.id)}
  onClick={()=>update(panel==='support'?{metal:sample.id}:{[draft.top]:sample.id})}>
  <img src={sample.image} alt="" loading="lazy"/>
  <span>{sample.kind==='glass'?`${sample.label} · ${glassCabinetArticle(sample.id,draft.glassFinish)}`:sample.kind==='metal'?`${sample.label} · ${sample.id}`:sample.label}</span>
 </button>;
 return <dialog ref={dialog} className="rd-furniture-surface-editor rd-cabinet-editor rd-table-editor" aria-label={tableConfiguratorKinds[kind]} onCancel={event=>event.preventDefault()}>
  <header className="rd-cabinet-bar">
   <span className="rd-cabinet-wordmark">ROOM DESIGN</span><h2>Конфигуратор мебели</h2>
   <button type="button" onClick={()=>window.top?.location.assign('/catalog?type='+kind)}>Назад в каталог</button>
   <CabinetFavorites items={specification.items} rate={euroRate} busy={specification.busy} onRemove={specification.remove}/>
   <div className="rd-cabinet-category"><span>Тип товара</span><CabinetSelect label="Тип товара" value={kind} options={furnitureConfiguratorOptions}
    onChange={value=>window.top?.location.assign('/catalog/configurator/'+(cabinetConfiguratorOptions.find(option=>option.value===value)?.kind??value))}/></div>
   <FurnitureProposalButton count={specification.items?.length||0} busy={specification.busy} onPrint={()=>void specification.print()}/>
   <button type="button" disabled={!source||!catalog} onClick={save}>{saved?'Сохранено':'Сохранить'}</button>
  </header>
  <div className="rd-cabinet-workspace">
   <aside className="rd-cabinet-sidebar">
    <nav className="rd-cabinet-tabs" aria-label="Настройки стола">
     {panels.map(([id,label])=><button type="button" key={id} aria-pressed={id===panel} onClick={()=>setPanel(id)}>{label}</button>)}
    </nav>
    <div className="rd-cabinet-panel" key={panel}>
     {error?<p role="alert">{error}</p>:specification.operation==='save'?<p role="status">Добавляем в спецификацию…</p>
      :specification.operation==='print'?<p role="status">Готовим PowerPoint…</p>:null}
     {panel==='models'?<section aria-label={tableConfiguratorKinds[kind]}>
      <h3>{tableConfiguratorKinds[kind]}</h3>
      <div className="rd-table-model-list">{tables[kind].map(table=><button key={table.id} type="button" aria-pressed={table.id===draft.model}
       onClick={()=>{if(table.id!==draft.model){setSource(undefined);update({model:table.id});}}}><span>{table.name}</span></button>)}</div>
     </section>:<section aria-label={panel==='top'?'Отделка столешницы':'Отделка опоры'}>
      <h3>{panel==='top'?'Столешница':draft.model==='neo'?'Металл пятки опоры':'Металл опоры'}</h3>
      {panel==='top'&&<>
       {isOklahoma?<div className="rd-cabinet-finish-field">
        <span>Диаметр столешницы</span>
        <CabinetSelect label="Диаметр столешницы" value={String(diameterMm)} options={oklahomaDiameterOptions}
         onChange={value=>update({oklahomaDiameterMm:Number(value)})}/>
       </div>:isMushroom?<div className="rd-cabinet-finish-field">
        <span>Диаметр столешницы</span><strong>{mushroomTable.diameterMm} мм · {mushroomTable.article}</strong>
       </div>:sizeValue!==undefined&&<div className="rd-table-size">
        <div className="rd-table-size-label"><label htmlFor={sizeId}>{isCrescend?'Ширина столешницы':'Диаметр столешницы'}</label><strong>{sizeValue} мм</strong></div>
        <input id={sizeId} type="range" min={sizeRange.min} max={sizeRange.max} step={sizeRange.step}
         value={sizeValue} aria-valuetext={`${sizeValue} мм`} onChange={event=>update(isCrescend
          ?{crescendWidthMm:event.currentTarget.valueAsNumber}:{monacoDiameterMm:event.currentTarget.valueAsNumber})}/>
        <div className="rd-table-size-limits" aria-hidden="true"><span>{sizeRange.min} мм</span><span>{sizeRange.max} мм</span></div>
       </div>}
       {isCrescend&&<div className="rd-table-shapes" role="group" aria-label="Форма столешницы">
        {crescendShapes.map(([code,name])=><button key={code} type="button" aria-pressed={draft.crescendShape===code}
         onClick={()=>update({crescendShape:code})}><TabletopShapeIcon code={code}/><span>{code} · {name}</span></button>)}
       </div>}
       <div className="rd-table-material-types">
        <button type="button" aria-pressed={draft.top==='ceramic'} onClick={()=>update({top:'ceramic'})}>Керамогранит</button>
        <button type="button" aria-pressed={draft.top==='glass'} onClick={()=>update({top:'glass'})}>Стекло</button>
       </div>
       {draft.top==='glass'&&<div className="rd-table-material-types" aria-label="Фактура стекла">
        <button type="button" aria-pressed={draft.glassFinish==='gloss'} onClick={()=>update({glassFinish:'gloss'})}>Глянцевое</button>
        <button type="button" aria-pressed={draft.glassFinish==='matte'} onClick={()=>update({glassFinish:'matte'})}>Матовое</button>
       </div>}
      </>}
      {panel==='top'&&draft.top==='ceramic'
       ?ceramicGroups.map(({group,samples})=>samples.length>0&&<section key={group} className="rd-cabinet-ceramic-group">
        <h4>Ценовая группа {group}</h4>
        <div className="rd-furniture-texture-samples">{samples.map(renderSample)}</div>
       </section>)
       :<div className="rd-furniture-texture-samples" role="group" aria-label="Образцы отделки">{visibleSamples?.map(renderSample)}</div>}
     </section>}
    </div>
   </aside>
   <div className="rd-cabinet-viewport">
    <FurnitureViewTools product="стол" showDimensions={showDimensions} canMeasure={!!size} onMeasure={()=>setShowDimensions(value=>!value)}
     selected={!!favorite} canFavorite={!!specification.items&&!specification.busy&&(!!favorite||!unavailable&&photoAvailable&&!!details)}
     onFavorite={()=>void specification.toggle(favorite,prepareSpecification)} count={specification.items?.length||0}>
     {size&&<p>{diameterMm===undefined?`Ширина ${size.width} мм · Глубина ${size.depth} мм`:`Диаметр ${diameterMm} мм`} · Высота {size.height} мм</p>}
    </FurnitureViewTools>
    {source&&bounds?<Canvas camera={{fov:33,position:[1.5,1.2,1.8]}} dpr={[1,1.5]}>
     <ambientLight intensity={1.25}/><directionalLight position={[3,5,2]} intensity={2}/>
     <Environment resolution={128}><Lightformer intensity={2} position={[0,3,1]} rotation={[Math.PI/2,0,0]} scale={[4,3,1]}/><Lightformer intensity={1.2} position={[-3,1,2]} rotation={[0,Math.PI/2,0]} scale={[4,3,1]}/></Environment>
     <TableScene source={source} bounds={bounds} top={top} metal={metal} gloss={glossy} diameterMm={diameterMm} modelId={draft.model} measurements={showDimensions?dimensions:undefined}
      crescendWidthMm={widthMm} crescendShape={isCrescend?draft.crescendShape:undefined} onMaterialsReady={setMaterialsReady}/>
     <CabinetPhoto capture={capturePhoto} onReady={setPhotoReady}/>
    </Canvas>:<div className="rd-table-model-status" role={assetError?'alert':'status'}>{assetError||'Загружаем 3D-модель…'}</div>}
    <CabinetPriceFooter price={price} rate={euroRate} opening={openingOrder} disabled={!photoAvailable||!details}
     onOrder={()=>void openOrder()}/>
   </div>
  </div>
  {order&&<CabinetOrder product={order.product} photo={order.photo} onClose={()=>setOrder(null)}/>}
 </dialog>;
}
