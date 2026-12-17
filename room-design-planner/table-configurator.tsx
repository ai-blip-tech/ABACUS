import {useFurnitureLanguage} from './furniture-language';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {ContactShadows,Environment,Html,Lightformer,OrbitControls} from '@react-three/drei';
import {AnimationMixer,BackSide,Box3,DoubleSide,Group,MathUtils,Mesh,MeshPhysicalMaterial,PerspectiveCamera,SRGBColorSpace,Texture,TextureLoader,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {tableConfiguratorKinds,type TableConfiguratorKind} from '../lib/planning-plan/table-configurator-kinds';
import {cabinetConfiguratorOptions} from '../lib/planning-plan/cabinet-configurator-kinds';
import {CabinetSelect} from './cabinet-select';
import {FurnitureConfiguratorHeader} from './furniture-configurator-header';
import {rememberFurnitureModel,useFurnitureDraftAutosave,writeFurnitureDraft} from './furniture-configurator-draft';
import {FurnitureTableSize} from './furniture-table-size';
import {cabinetCatalog,type CabinetCatalog,type CabinetSample} from './modular-cabinets';
import {cabinetTexturedMetalFinishes,DEFAULT_CABINET_METAL} from './cabinet-metal-finishes.mjs';
import {glassCabinetArticle} from './cabinet-front-finishes.mjs';
import {CabinetOrder} from './cabinet-order';
import type {CabinetOrderProduct} from '../lib/cabinet-order';
import {CabinetPhoto,type CaptureCabinet} from './cabinet-photo';
import {CabinetPriceFooter} from './cabinet-price-footer';
import {CabinetDimensions} from './cabinet-dimensions';
import {CabinetFavorites} from './cabinet-favorites';
import {FurnitureViewTools} from './cabinet-specification-controls';
import {catalogSpecificationScope,type CabinetSpecification} from './cabinet-specification';
import {useFurnitureSpecification} from './use-furniture-specification';
import {cabinetEuro,cabinetRubles,formatCabinetEuro,useCabinetEuroRate} from './cabinet-currency';
import {isLiftTable,prepareTableLift} from './table-lift';
import {tableMetalMaterial} from './table-metal-finish';
import {defaultMushroomVariant,fixedCatalogFurniture,fixedCoffeeTables,fixedDiningTable,fixedDiningTables,isMushroomVariant,isSixMmTableCeramic,mushroomVariants,
 isRoundDiningModel,oklahomaHeightMm,oklahomaVariants,roundDiningTable,roundDiningTables,tableRetailPrice,
 type FixedCoffeeModel,type FixedDiningModel,type MushroomVariant,type RoundDiningModel,type TableModel} from './table-pricing';
import type {CatalogFurniture} from './sonorous-furniture';
import {hasFixedBlackTube,tableSpecificationDetails} from './table-specification';
import {fixedTableDepthMm,fixedTableShapes,tabletopOutline,type FixedTableShape} from './tabletop-shapes';
import {fitSlabMap,type SlabMap,type TabletopSize} from './table-slab-texture';
import './table-configurator.css';

const eklipseClosed='eklipse-close';
const eklipseOpen='eklipse-unfold';
const coffeeFamilies={
 eklipse:{name:'Eklipse',models:[eklipseClosed,eklipseOpen]},
 gio:{name:'GIO',models:['ct-set4-a','ct-set4-b']},
 maxi:{name:'Maxi',models:['maxi-triple-a','maxi-triple-b']},
 plato:{name:'Plato',models:['ct-plt-set-a','ct-plt-set-b']},
 box:{name:'Box',models:['es80d','es90d','es91d']},
 pebble:{name:'Pebble',models:['ct-set-pebble-a','ct-set-pebble-b','ct-set-pebble-c']},
} satisfies Record<string,{name:string;models:[FixedCoffeeModel,...FixedCoffeeModel[]]}>;
type TableCardId=TableModel|keyof typeof coffeeFamilies;
const coffeeFamilyIds=Object.keys(coffeeFamilies) as (keyof typeof coffeeFamilies)[];
const isCoffeeFamily=(card:TableCardId):card is keyof typeof coffeeFamilies=>Object.hasOwn(coffeeFamilies,card);
const coffeeFamilyFor=(model:string)=>coffeeFamilyIds.find(id=>coffeeFamilies[id].models.some(variant=>variant===model));

const fixedCards=(kind:TableConfiguratorKind)=>(Object.keys(fixedCoffeeTables) as FixedCoffeeModel[])
 .filter(id=>(fixedCatalogFurniture(id)?.category??'coffee_table')===kind&&!coffeeFamilyFor(id))
 .map(id=>({id,name:fixedCoffeeTables[id].name}));

const tables={
 dining_table:[
  {id:'crescend',name:'Crescend Dining Table'},{id:'monaco',name:'Monaco Dining Table'},
  ...(Object.keys(fixedDiningTables) as FixedDiningModel[]).filter(id=>id!=='crescend')
   .map(id=>({id,name:fixedDiningTables[id].name+' Dining Table'})),
  ...(Object.keys(roundDiningTables) as RoundDiningModel[]).filter(id=>id!=='monaco')
   .map(id=>({id,name:roundDiningTables[id].name})),
 ],
 coffee_table:[
  {id:'mushroom',name:'Mushroom Side Table'},{id:'oklahoma',name:'Oklahoma Coffee Table'},{id:'neo',name:'Neo Side Table'},
  ...fixedCards('coffee_table'),
  ...coffeeFamilyIds.map(id=>({id,name:coffeeFamilies[id].name})),
 ],
 mirror:fixedCards('mirror'),
 nightstand:fixedCards('nightstand'),
 console:fixedCards('console'),
 shelving:fixedCards('shelving'),
} satisfies Record<TableConfiguratorKind,{id:TableCardId;name:string}[]>;
const panels=[['models','Модели'],['top','Столешница'],['support','Опора']] as const;
type Panel=typeof panels[number][0];
const finishTargets=[['front','Фасад'],['body','Корпус'],['shelf','Полка']] as const;
type FinishTarget=typeof finishTargets[number][0];
type FinishDraft={top:'ceramic'|'glass';ceramic:string;glass:string;glassFinish:'gloss'|'matte'};
type GlassFinishDraft=Pick<FinishDraft,'glass'|'glassFinish'>;
type Draft=FinishDraft&{model:TableModel;frontFinish:FinishDraft;shelfFinish:GlassFinishDraft;metal:string;
 roundDiningDiameters:Partial<Record<RoundDiningModel,number>>;oklahomaDiameterMm:number;mushroomVariant:MushroomVariant;
 diningWidthMm:number;diningShape:FixedTableShape;neoRaised:boolean;bistroRaised:boolean};
const oklahomaDiameterOptions=oklahomaVariants.map(({diameterMm,article})=>({value:String(diameterMm),label:`${diameterMm} мм · ${article}`}));
const oklahomaMaxDiameterMm=Math.max(...oklahomaVariants.map(({diameterMm})=>diameterMm));
const mushroomOptions=Object.entries(mushroomVariants).map(([value,{article,diameterMm,heightMm}])=>({
 value,label:`Ø${diameterMm} · высота ${heightMm} мм${article?` · ${article}`:''}`,
}));
const mushroomMaxDiameterMm=Math.max(...Object.values(mushroomVariants).map(({diameterMm})=>diameterMm));
const texturedMetalIds=new Set(cabinetTexturedMetalFinishes.map(([id])=>id));
const crescendMountingPlateInsetMeters=.1;
const defaultDraft:Omit<Draft,'model'>={top:'ceramic',ceramic:'ceramic-0',glass:'WHT',glassFinish:'gloss',metal:DEFAULT_CABINET_METAL,
 frontFinish:{top:'glass',ceramic:'ceramic-0',glass:'WHT',glassFinish:'gloss'},
 shelfFinish:{glass:'WHT',glassFinish:'gloss'},
 roundDiningDiameters:{},oklahomaDiameterMm:900,mushroomVariant:defaultMushroomVariant,
 diningWidthMm:fixedDiningTables.crescend.width.original,diningShape:'SR',neoRaised:false,bistroRaised:false};
const assetUrl=(name:string)=>new URL((import.meta.env?.BASE_URL||'/')+'tables/'+name,location.origin).href;
const models=new Map<string,Promise<Group>>();
const textures=new Map<string,Promise<Texture>>();

function savedSize(value:unknown,{min,max,step,original}:typeof roundDiningTables.monaco.diameter){
 return typeof value==='number'&&Number.isInteger(value)&&value>=min&&value<=max&&(value-min)%step===0?value:original;
}

function readDraft(kind:TableConfiguratorKind,key:string,fallback:Draft={...defaultDraft,model:tables[kind][0].id}):Draft{
 try{
  const draft=JSON.parse(localStorage.getItem(key)||'null');
  if(!draft)return fallback;
  // Restore previews saved before the standalone Mushroom cards were grouped.
  const legacyMushroom=kind==='coffee_table'&&draft.model!=='mushroom'&&isMushroomVariant(draft.model)?draft.model:undefined;
  const model=legacyMushroom?'mushroom':draft.model;
  const cardId=kind==='coffee_table'?coffeeFamilyFor(model)??model:model;
  if(!tables[kind].some(table=>table.id===cardId))return fallback;
  const mushroomVariant=legacyMushroom??(isMushroomVariant(draft.mushroomVariant)?draft.mushroomVariant:defaultMushroomVariant);
  const dining=fixedDiningTable(model);
  const shape=draft.diningShape??draft.crescendShape;
  return {...fallback,...draft,model,mushroomVariant,top:draft.top==='glass'&&!dining?.onlySixMmCeramic?'glass':'ceramic',glassFinish:draft.glassFinish==='matte'?'matte':'gloss',
   frontFinish:{...defaultDraft.frontFinish,...draft.frontFinish,
    top:draft.frontFinish?.top==='ceramic'?'ceramic':'glass',
    glassFinish:draft.frontFinish?.glassFinish==='matte'?'matte':'gloss'},
   shelfFinish:{glass:draft.shelfFinish?.glass??defaultDraft.shelfFinish.glass,
    glassFinish:draft.shelfFinish?.glassFinish==='matte'?'matte':'gloss'},
   roundDiningDiameters:{
    ...draft.roundDiningDiameters,
    monaco:draft.roundDiningDiameters?.monaco??(draft.monacoDiameterMm===900?1000:draft.monacoDiameterMm),
    jetty:typeof draft.roundDiningDiameters?.jetty==='number'
     ?Math.min(draft.roundDiningDiameters.jetty,roundDiningTables.jetty.diameter.max):undefined,
   },
   oklahomaDiameterMm:oklahomaVariants.find(({diameterMm})=>diameterMm===draft.oklahomaDiameterMm)?.diameterMm??defaultDraft.oklahomaDiameterMm,
   diningWidthMm:savedSize(draft.diningWidthMm??draft.crescendWidthMm,dining?.width??fixedDiningTables.crescend.width),
   diningShape:dining?.shapes.includes(shape)?shape:dining?.shapes[0]??defaultDraft.diningShape,neoRaised:draft.neoRaised===true,bistroRaised:draft.bistroRaised===true};
 }catch{return fallback;}
}

type TableAsset=TableModel|MushroomVariant;
const modelVersions:Partial<Record<TableAsset,number>>={crescend:2,monaco:5,oklahoma:3,mushroom:3,neo:3,boomerang:2,stripe:2,lama:2,
 [eklipseClosed]:4,anchor:2,swing:2,'bistro-lift':3,jetty:2,es80d:2,es90d:2,es91d:2,'bs-rnd':2,'klbs-42':4,'klbs-42s':5};

function loadModel(id:TableAsset,shape?:FixedTableShape) {
 const version=modelVersions[id];
 const asset=shape?`${id}-${shape}`:id;
 const file=asset+'.glb'+(version?'?v='+version:'');
 if(!models.has(file))models.set(file,new GLTFLoader().loadAsync(assetUrl(file)).then(({scene,animations})=>{
  scene.animations=animations;
  return scene;
 }).catch(error=>{
  models.delete(file);
  throw error;
 }));
 return models.get(file)!;
}

function loadTexture(url:string) {
 if(!textures.has(url))textures.set(url,new TextureLoader().loadAsync(url).then(texture=>{
  texture.colorSpace=SRGBColorSpace;
  texture.flipY=false;
  return texture;
 }).catch(error=>{textures.delete(url);throw error;}));
 return textures.get(url)!;
}

function glossyFinish(sample:CabinetSample|undefined,glassFinish:FinishDraft['glassFinish']){
 return sample?.kind==='glass'?glassFinish==='gloss':!!sample&&/-SHN\s*$/i.test(sample.label);
}

function tableFinishMaterial(sample:CabinetSample|undefined,gloss:boolean){
 const matteCeramic=sample?.kind==='ceramic'&&/-MAT\s*$/i.test(sample.label);
 return new MeshPhysicalMaterial({
  color:'#fff',
  side:DoubleSide,
  roughness:matteCeramic?0.94:gloss?0.2:0.52,
  clearcoat:matteCeramic?0:gloss?0.75:0.05,
  specularIntensity:matteCeramic?0:1,
 });
}

function TableMotionButton({label,description,raised,onToggle}:{label:string;description?:string;raised:boolean;onToggle:()=>void}){
 return <button type="button" className="rd-cabinet-ruler"
  title={description?`${label} · ${description}`:label} aria-label={label} aria-description={description}
  onPointerDown={event=>event.stopPropagation()} onPointerUp={event=>event.stopPropagation()} onClick={onToggle}>
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
   strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d={raised?'M12 5v14m-5-5 5 5 5-5':'M12 19V5m-5 5 5-5 5 5'}/>
  </svg>
 </button>;
}

type EklipseInteraction={opened:boolean;toggle:()=>void;onSettled:(opened:boolean|undefined)=>void};

function useEklipseMotion(model:Group,opened:boolean|undefined,onSettled:EklipseInteraction['onSettled']|undefined){
 const motion=useMemo(()=>{
  const clip=model.animations.find(clip=>clip.name==='Open');
  if(!clip)return;
  const mixer=new AnimationMixer(model);
  const action=mixer.clipAction(clip).play();
  action.paused=true;
  return {
   progress:undefined as number|undefined,
   start:0,
   elapsed:0,
   apply(progress:number){
    action.time=progress*clip.duration;
    mixer.update(0);
    this.progress=progress;
   },
  };
 },[model]);
 useLayoutEffect(()=>{
  if(!motion||opened===undefined)return;
  if(motion.progress===undefined||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   motion.apply(Number(opened));
  }
  motion.start=motion.progress!;
  motion.elapsed=0;
  onSettled?.(motion.progress===Number(opened)?opened:undefined);
 },[motion,opened,onSettled]);
 useFrame((_,delta)=>{
  if(!motion||opened===undefined||motion.progress===Number(opened))return;
  motion.elapsed+=Math.min(delta,.065);
  const time=Math.min(1,motion.elapsed/.8);
  const progress=MathUtils.lerp(motion.start,Number(opened),MathUtils.smoothstep(time,0,1));
  motion.apply(progress);
  if(progress===Number(opened))onSettled?.(opened);
 });
}

function TableScene({source,bounds,top,front,shelf,metal,gloss,frontGloss,shelfGloss,diameterMm,modelId,widthMm,heightMm,measurements,onMaterialsReady,needsTop,needsMetal,verticalFinish,nominalSize,liftHeightMm,onLiftSettled,motionControl,eklipse,resizeTopOnly}:{
 source:Group;bounds:Vector3;top?:CabinetSample;front?:CabinetSample;shelf?:CabinetSample;metal?:CabinetSample;
 gloss:boolean;frontGloss:boolean;shelfGloss:boolean;diameterMm?:number;widthMm?:number;resizeTopOnly?:boolean;
 needsTop:boolean;needsMetal:boolean;verticalFinish:boolean;modelId:TableModel;heightMm?:number;
 liftHeightMm?:number;onLiftSettled:(heightMm:number)=>void;motionControl?:ReactNode;eklipse?:EklipseInteraction;
 nominalSize?:Pick<CatalogFurniture,'widthMm'|'heightMm'|'depthMm'>;measurements?:[number,number,number];onMaterialsReady:(ready:boolean)=>void}){
 const {camera,gl,size}=useThree();
 const model=useMemo(()=>source.clone(true),[source]);
 const interactiveTop=eklipse!==undefined;
 const eklipseTop=useMemo(()=>{
  if(!interactiveTop)return;
  const mesh=model.getObjectsByProperty('isMesh',true).find(part=>part.userData.tableSurface==='top');
  if(!(mesh instanceof Mesh))return;
  mesh.geometry.computeBoundingBox();
  const bounds=mesh.geometry.boundingBox!;
  return {mesh,centre:bounds.getCenter(new Vector3()),top:bounds.max.y};
 },[model,interactiveTop]);
 useEklipseMotion(model,eklipse?.opened,eklipse?.onSettled);
 useEffect(()=>{
  if(!interactiveTop)return;
  return()=>{gl.domElement.style.cursor='';};
 },[gl,interactiveTop]);
 const lift=useMemo(()=>isLiftTable(modelId)?prepareTableLift(modelId,model):undefined,[model,modelId]);
 const renderedLiftHeight=useRef<number>(undefined);
 const motionControlAnchor=useRef<Group>(null);
 const cameraRight=useMemo(()=>new Vector3(),[]);
 const motionControlClearance=Math.max(.12,(diameterMm===undefined?bounds.x:diameterMm/1000)*.25);
 const moveLiftTo=useCallback((heightMm:number)=>{
  if(!lift)return;
  lift.moveTo(heightMm);
  if(motionControlAnchor.current){
   motionControlAnchor.current.position.y=lift.totalHeightMm(heightMm)/1000+motionControlClearance;
  }
 },[lift,motionControlClearance]);
 useLayoutEffect(()=>{
  if(!lift||liftHeightMm===undefined)return;
  if(renderedLiftHeight.current===undefined||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   renderedLiftHeight.current=liftHeightMm;
  }
  moveLiftTo(renderedLiftHeight.current);
  if(renderedLiftHeight.current===liftHeightMm)onLiftSettled(liftHeightMm);
 },[lift,liftHeightMm,onLiftSettled,moveLiftTo]);
 useFrame((_,delta)=>{
  const anchor=motionControlAnchor.current;
  if(anchor){
   cameraRight.setFromMatrixColumn(camera.matrixWorld,0);
   const offset=bounds.x*.29;
   anchor.position.x=cameraRight.x*offset;
   anchor.position.z=cameraRight.z*offset;
   if(eklipseTop){
    const {position}=eklipseTop.mesh;
    anchor.position.x+=position.x+eklipseTop.centre.x;
    anchor.position.z+=position.z+eklipseTop.centre.z;
    anchor.position.y=position.y+eklipseTop.top+motionControlClearance;
   }
  }
  const current=renderedLiftHeight.current;
  if(!lift||liftHeightMm===undefined||current===undefined||current===liftHeightMm)return;
  const next=MathUtils.damp(current,liftHeightMm,12,delta);
  const settled=Math.abs(next-liftHeightMm)<.5;
  renderedLiftHeight.current=settled?liftHeightMm:next;
  moveLiftTo(renderedLiftHeight.current);
  if(settled)onLiftSettled(liftHeightMm);
 });
 const isOklahoma=modelId==='oklahoma';
 const isMushroom=modelId==='mushroom';
 const dining=fixedDiningTable(modelId);
 const maximumRoundDiameter=roundDiningTable(modelId)?.diameter.max;
 const height=(heightMm??nominalSize?.heightMm??bounds.y*1000)/1000;
 const finishDepth=verticalFinish?bounds.y:bounds.z;
 const frameHeight=interactiveTop?fixedCoffeeTables[eklipseOpen].heightMm/1000:
  lift?lift.totalHeightMm(lift.maxMm)/1000:height;
 const frameBounds=useMemo(()=>{
  if(diameterMm!==undefined){
   const maxDiameter=(isMushroom?mushroomMaxDiameterMm:isOklahoma?oklahomaMaxDiameterMm:maximumRoundDiameter??bounds.x*1000)/1000;
   return new Vector3(maxDiameter,frameHeight,maxDiameter);
  }
  if(interactiveTop)return new Vector3(bounds.x,frameHeight,fixedCoffeeTables[eklipseOpen].depthMm/1000);
  if(lift)return new Vector3(bounds.x,frameHeight,bounds.z);
  if(dining)return new Vector3(dining.width.max/1000,frameHeight,fixedTableDepthMm/1000);
  if(nominalSize)return new Vector3(nominalSize.widthMm/1000,frameHeight,nominalSize.depthMm/1000);
  return bounds;
 },[bounds,frameHeight,lift,interactiveTop,diameterMm!==undefined,isOklahoma,isMushroom,dining,maximumRoundDiameter,nominalSize]);
 const scale=1/Math.max(bounds.x,bounds.y,bounds.z);
 const focus=frameHeight*scale/2;
 const topSize=useRef<TabletopSize>({widthMm:bounds.x*1000,depthMm:finishDepth*1000});
 const slabMap=useRef<SlabMap|null>(null);
 const fixedParts=useMemo(()=>{
  if(!dining)return;
  const slabBounds=new Box3(),supportBounds=new Box3();
  const slabs:Mesh[]=[],supports:Mesh[]=[];
  model.traverse(part=>{
   if(!(part instanceof Mesh))return;
   const role=part.userData.tableSurface;
   if(role==='top'||role==='glassBacking'){
    slabBounds.expandByObject(part,true);
    slabs.push(part);
   }else if(role==='connector'){
    slabs.push(part);
   }else{
    supportBounds.expandByObject(part,true);
    supports.push(part);
   }
  });
  return {slabs,supports,slabSize:slabBounds.getSize(new Vector3()),supportSize:supportBounds.getSize(new Vector3())};
 },[model,dining]);
 useLayoutEffect(()=>{
  if(diameterMm!==undefined){
   if(isOklahoma||isMushroom&&!resizeTopOnly){
    const diameter=diameterMm/1000;
    model.scale.set(diameter/bounds.x,height/bounds.y,diameter/bounds.z);
   }else{
    const factor=diameterMm/(bounds.x*1000);
    model.traverse(part=>{
     if(part instanceof Mesh&&['top','glassBacking'].includes(part.userData.tableSurface))part.scale.set(factor,1,factor);
    });
   }
   topSize.current={widthMm:diameterMm,depthMm:diameterMm};
  }else if(fixedParts&&dining&&widthMm!==undefined){
   const {slabs,supports,slabSize,supportSize}=fixedParts;
   const width=widthMm/1000,depth=fixedTableDepthMm/1000;
   for(const slab of slabs)slab.scale.set(width/slabSize.x,1,depth/slabSize.z);
   for(const support of supports){
    if(support.userData.tableMountingPlate){
     support.geometry.computeBoundingBox();
     const plate=support.geometry.boundingBox!.getSize(new Vector3());
     const reduction=2*crescendMountingPlateInsetMeters;
     support.scale.set(1-reduction/plate.x,1,1-reduction/plate.z);
    }else if(dining.perimeterFrame){
     // Keep the supplier's tabletop overhang as the frame expands or contracts.
     support.scale.set((width+supportSize.x-slabSize.x)/supportSize.x,1,(depth+supportSize.z-slabSize.z)/supportSize.z);
    }else if(modelId!=='crescend'){
     // Free-standing supports keep their original size when they fit beneath the selected top.
     support.scale.set(Math.min(1,.9*width/supportSize.x),1,Math.min(1,.9*depth/supportSize.z));
    }
   }
   topSize.current={widthMm,depthMm:fixedTableDepthMm};
  }else if(nominalSize){
   const {widthMm,depthMm}=nominalSize;
   model.scale.set(widthMm/(1000*bounds.x),height/bounds.y,depthMm/(1000*bounds.z));
   topSize.current={widthMm,depthMm};
  }else{
   topSize.current={widthMm:bounds.x*1000,depthMm:finishDepth*1000};
  }
  if(slabMap.current)fitSlabMap(slabMap.current,topSize.current);
 },[model,modelId,bounds,diameterMm,height,isOklahoma,isMushroom,fixedParts,dining,widthMm,finishDepth,nominalSize,resizeTopOnly]);
 useEffect(()=>{
  if(!(camera instanceof PerspectiveCamera))return;
  const vertical=camera.fov*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*size.width/Math.max(1,size.height));
  const distance=frameBounds.length()*scale*.53/Math.sin(Math.min(vertical,horizontal)/2);
  camera.position.copy((verticalFinish?new Vector3(.21,.1,1):new Vector3(.82,.55,1)).normalize().multiplyScalar(distance)).add(new Vector3(0,focus,0));
  camera.lookAt(0,focus,0);
 },[camera,frameBounds,focus,scale,size.width,size.height,verticalFinish]);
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
  let mappedFront:Texture|undefined;
  const topMaterial=tableFinishMaterial(top,gloss);
  const frontMaterial=front?tableFinishMaterial(front,frontGloss):undefined;
  const shelfMaterial=shelf?tableFinishMaterial(shelf,shelfGloss):undefined;
  let metalMaterial:MeshPhysicalMaterial|undefined;
  Promise.all([
   top&&loadTexture(top.image),
   front&&loadTexture(front.image),
   shelf&&loadTexture(shelf.image),
   metal&&loadTexture(metal.image),
  ]).then(([topMap,frontMap,shelfMap,metalMap])=>{
   if(!current)return;
   if(topMap&&top?.kind==='ceramic'&&top.slabWidthMm&&top.slabHeightMm){
    mappedTop=topMap.clone();
    slabMap.current={texture:mappedTop,widthMm:top.slabWidthMm,heightMm:top.slabHeightMm};
    fitSlabMap(slabMap.current,topSize.current);
    mappedTop.needsUpdate=true;
   }
   topMaterial.map=mappedTop||topMap||null;
   if(frontMaterial&&frontMap){
    if(front?.kind==='ceramic'&&front.slabWidthMm&&front.slabHeightMm){
     mappedFront=frontMap.clone();
     fitSlabMap({texture:mappedFront,widthMm:front.slabWidthMm,heightMm:front.slabHeightMm},topSize.current);
     mappedFront.needsUpdate=true;
    }
    frontMaterial.map=mappedFront||frontMap;
   }
   if(shelfMaterial&&shelfMap)shelfMaterial.map=shelfMap;
   if(metal&&metalMap)metalMaterial=tableMetalMaterial(metal.id,metalMap,isOklahoma||metal.id.endsWith('T'));
   model.traverse(part=>{
    if(!(part instanceof Mesh))return;
    if((part.userData.tableSurface==='top'||part.userData.tableSurface==='cladding')&&topMap)part.material=topMaterial;
    if(part.userData.tableSurface==='facade'&&frontMaterial&&frontMap)part.material=frontMaterial;
    if(part.userData.tableSurface==='shelf'&&shelfMaterial&&shelfMap)part.material=shelfMaterial;
    if(part.userData.tableSurface==='support'&&metalMaterial)part.material=metalMaterial;
   });
   onMaterialsReady((!needsTop||!!topMap)&&(!front||!!frontMap)&&(!shelf||!!shelfMap)&&(!needsMetal||!!metalMap));
  }).catch(error=>console.warn('Не удалось загрузить материал стола',error));
  return()=>{
   current=false;
   slabMap.current=null;
   topMaterial.dispose();
   frontMaterial?.dispose();
   shelfMaterial?.dispose();
   metalMaterial?.dispose();
   mappedTop?.dispose();
   mappedFront?.dispose();
  };
 },[model,bounds,top,front,shelf,metal,gloss,frontGloss,shelfGloss,isOklahoma,onMaterialsReady,needsTop,needsMetal]);
 return <>
  <group scale={scale}>
   <primitive object={model}
    onPointerMove={interactiveTop?event=>{
     const onTop=event.object.userData.tableSurface==='top';
     if(onTop)event.stopPropagation();
     gl.domElement.style.cursor=onTop?'pointer':'';
    }:undefined}
    onPointerOut={interactiveTop?()=>{gl.domElement.style.cursor='';}:undefined}
    onClick={eklipse?event=>{
     if(event.button===0&&event.delta<=4&&event.object.userData.tableSurface==='top'){
      event.stopPropagation();
      eklipse.toggle();
     }
    }:undefined}/>
   {motionControl&&<group ref={motionControlAnchor}>
    <Html center zIndexRange={[24,21]} style={{pointerEvents:'none'}}>{motionControl}</Html>
   </group>}
   {measurements&&<group name="cabinet-measurements"><CabinetDimensions dimensions={measurements}/></group>}
  </group>
  <ContactShadows key={`${source.uuid}:${diameterMm??widthMm??0}`} position={[0,-.002,0]} opacity={.23} scale={2.5} blur={2.4} far={.55} frames={1}/>
  <OrbitControls target={[0,focus,0]} minDistance={.6} maxDistance={6} enablePan={false} maxPolarAngle={Math.PI*.52}/>
 </>;
}

function TabletopShapeIcon({code}:{code:FixedTableShape}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const context=canvas.current?.getContext('2d');
  if(!context)return;
  const points=tabletopOutline(code,2000).getPoints(24);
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
 const {t,language}=useFurnitureLanguage();
 const modelCards=useMemo(()=>{
  const cards=tables[kind];
  if(kind!=='dining_table'&&kind!=='coffee_table')return cards;
  const byName=new Intl.Collator('en',{numeric:true});
  return [...cards].sort((a,b)=>byName.compare(a.name,b.name));
 },[kind]);
 const dialog=useRef<HTMLDialogElement>(null);
 const capturePhoto=useRef<CaptureCabinet|null>(null);
 const storageKey='roomdesign:catalog-table:'+kind;
 const modelDraftKey=(card:TableCardId)=>storageKey+':'+card;
 const [draft,setDraft]=useState(()=>{
  const previous=readDraft(kind,storageKey);
  const requested=new URLSearchParams((window.top??window).location.search).get('model');
  const card=tables[kind].find(item=>item.id===requested)?.id;
  if(!card||card===(coffeeFamilyFor(previous.model)??previous.model))return previous;
  const model=isCoffeeFamily(card)?coffeeFamilies[card].models[0]:card;
  return readDraft(kind,modelDraftKey(card),{...defaultDraft,model});
 });
 const [panel,setPanel]=useState<Panel>('models');
 const [finishTarget,setFinishTarget]=useState<FinishTarget>('front');
 const [catalog,setCatalog]=useState<CabinetCatalog>();
 const [loadedModel,setLoadedModel]=useState<{asset:string;group:Group}>();
 const [error,setError]=useState('');
 const [assetError,setAssetError]=useState('');
 const [saved,setSaved]=useState(false);
 useFurnitureDraftAutosave(draft,persistDraft,()=>setError('Не удалось сохранить конфигурацию.'));
 const [photoReady,setPhotoReady]=useState(false);
 const [materialsReady,setMaterialsReady]=useState(false);
 const [showDimensions,setShowDimensions]=useState(false);
 const [settledLiftHeight,setSettledLiftHeight]=useState<number>();
 const [settledEklipse,setSettledEklipse]=useState<boolean>();
 const [openingOrder,setOpeningOrder]=useState(false);
 const [order,setOrder]=useState<{product:CabinetOrderProduct;photo:Blob}|null>(null);
 const euroRate=useCabinetEuroRate(true);
 const specification=useFurnitureSpecification(catalogSpecificationScope,euroRate,catalog,setError);
 const isOklahoma=draft.model==='oklahoma';
 const mushroom=draft.model==='mushroom'?mushroomVariants[draft.mushroomVariant]:undefined;
 const roundModel=isRoundDiningModel(draft.model)?draft.model:undefined;
 const roundDining=roundModel?roundDiningTable(roundModel):undefined;
 const roundDiameter=roundDining&&roundModel?savedSize(draft.roundDiningDiameters[roundModel],roundDining.diameter):undefined;
 const diameterMm=mushroom?.diameterMm??(isOklahoma?draft.oklahomaDiameterMm:roundDiameter);
 const dining=fixedDiningTable(draft.model);
 const widthMm=dining?draft.diningWidthMm:undefined;
 const shape=dining?draft.diningShape:undefined;
 const assetId=mushroom?draft.mushroomVariant:draft.model;
 const isEklipse=assetId===eklipseClosed||assetId===eklipseOpen;
 const openedEklipse=assetId===eklipseOpen;
 const renderAsset=isEklipse?eklipseClosed:assetId;
 const modelAsset=shape?`${renderAsset}-${shape}`:renderAsset;
 const source=loadedModel?.asset===modelAsset?loadedModel.group:undefined;
 const lift=useMemo(()=>isLiftTable(draft.model)&&source?prepareTableLift(draft.model,source):undefined,[draft.model,source]);
 const liftDraftKey=draft.model==='neo'?'neoRaised':'bistroRaised';
 const liftRaised=draft[liftDraftKey];
 const liftHeightMm=lift?(liftRaised?lift.maxMm:lift.minMm):undefined;
 const heightMm=lift&&liftHeightMm!==undefined?lift.totalHeightMm(liftHeightMm):
  mushroom?.heightMm??(isOklahoma?oklahomaHeightMm:roundDining?.heightMm);
 const sizeValue=diameterMm??widthMm;
 const sizeRange=dining?.width??roundDining?.diameter;
 const coffee=fixedCatalogFurniture(draft.model);
 const frameFinish=coffee?.surfaces==='frame';
 const cladding=coffee?.surfaces==='cladding';
 const separateFront=!!coffee?.frontSurcharge;
 const hasGlassShelf=!!coffee?.lowerGlassShelf;
 const activeFinishTarget=finishTarget==='shelf'&&!hasGlassShelf?'front':finishTarget;
 const editFront=separateFront&&activeFinishTarget==='front';
 const editShelf=hasGlassShelf&&activeFinishTarget==='shelf';
 const allowTop=coffee?.surfaces!=='metal';
 const allowMetal=!frameFinish&&!cladding;
 const topKind=frameFinish?'ceramic':draft.top;
 const tabletopLabel=separateFront?'Отделка':cladding?'Фасад':frameFinish?'Рама':'Столешница';
 const metalLabel=hasFixedBlackTube(draft.model)?'Металл пятки опоры':kind==='shelving'?'Металл каркаса':
  kind==='nightstand'?'Цвет опоры':'Металл опоры';
 const activePanel=panel==='top'&&!allowTop||panel==='support'&&!allowMetal?'models':panel;
 const familyId=coffeeFamilyFor(draft.model);
 const family=familyId?coffeeFamilies[familyId]:undefined;
 const variantsInModels=familyId==='plato'||familyId==='box'||familyId==='pebble';
 const modelVariantLabel=familyId==='plato'?'Диаметр столешницы':familyId==='box'?'Размер столешницы':'Вариант стола';
 const variantOptions=mushroom?mushroomOptions:isEklipse?undefined:family?.models.map(value=>{
  const item=fixedCoffeeTables[value];
  const label=familyId==='plato'?`Ø${item.widthMm} мм · ${item.article}`:
   familyId==='box'?`${item.widthMm} × ${item.depthMm} мм · ${item.article}`:item.name;
  return {value,label};
 });
 const cardId=familyId??draft.model;
 useLayoutEffect(()=>{rememberFurnitureModel(kind,cardId);},[kind,cardId]);
 const bounds=useMemo(()=>source&&new Box3().setFromObject(source,true).getSize(new Vector3()),[source]);
 const dimensions:[number,number,number]|undefined=bounds&&[
  sizeValue===undefined?(coffee?coffee.widthMm/1000:bounds.x):sizeValue/1000,
  (heightMm??coffee?.heightMm??bounds.y*1000)/1000,
  diameterMm!==undefined?diameterMm/1000:dining?fixedTableDepthMm/1000:coffee?coffee.depthMm/1000:bounds.z,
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
  loadModel(renderAsset,shape).then(group=>{if(current)setLoadedModel({asset:modelAsset,group});})
   .catch(()=>{if(current)setAssetError('Не удалось загрузить 3D-модель.');});
  return()=>{current=false;};
 },[renderAsset,shape,modelAsset]);
 const metalSamples=allowMetal?catalog?.metalFinishes?.filter(sample=>!(isOklahoma||coffee?.texturedMetalOnly)||texturedMetalIds.has(sample.id)):undefined;
 // The factory excludes 3 mm Anthracite from nightstand tops (Sonorous p. 42).
 const ceramicGroups34Only=frameFinish||kind==='nightstand';
 const topSamples=allowTop?catalog?.samples.filter(sample=>
  sample.kind===topKind&&(!dining?.onlySixMmCeramic||isSixMmTableCeramic(sample))&&
  (!ceramicGroups34Only||sample.kind!=='ceramic'||sample.priceGroup===3||sample.priceGroup===4)
 ):undefined;
 const frontDraft=draft.frontFinish;
 const shelfDraft=draft.shelfFinish;
 const shelfSamples=hasGlassShelf?catalog?.samples.filter(sample=>sample.kind==='glass'):undefined;
 const frontSamples=separateFront?catalog?.samples.filter(sample=>sample.kind===frontDraft.top):undefined;
 const top=topSamples?.find(sample=>sample.id===draft[topKind])||topSamples?.find(sample=>sample.id===defaultDraft[topKind])||topSamples?.[0];
 const front=frontSamples?.find(sample=>sample.id===frontDraft[frontDraft.top])||
  frontSamples?.find(sample=>sample.id===defaultDraft.frontFinish[frontDraft.top])||frontSamples?.[0];
 const shelf=shelfSamples?.find(sample=>sample.id===shelfDraft.glass)||
  shelfSamples?.find(sample=>sample.id===defaultDraft.shelfFinish.glass)||shelfSamples?.[0];
 const selectedFinish=editShelf?shelfDraft:editFront?frontDraft:draft;
 const selectedKind=editShelf?'glass':editFront?frontDraft.top:topKind;
 const metal=metalSamples?.find(sample=>sample.id===draft.metal)||metalSamples?.find(sample=>sample.id===DEFAULT_CABINET_METAL);
 const selectedSample=activePanel==='support'?metal:editShelf?shelf:editFront?front:top;
 const visibleSamples=activePanel==='support'?metalSamples:editShelf?shelfSamples:editFront?frontSamples:topSamples;
 const ceramicGroups=[2,3,4].map(group=>({group,samples:visibleSamples?.filter(sample=>sample.priceGroup===group)||[]}));
 const frontFinish=front&&{sample:front,glassFinish:frontDraft.glassFinish};
 const shelfFinish=shelf&&{sample:shelf,glassFinish:shelfDraft.glassFinish};
 const selectedTable=tables[kind].find(table=>table.id===cardId);
 const categoryTitle=t(tableConfiguratorKinds[kind]);
 const variantName=mushroom?mushroom.article??`Ø${mushroom.diameterMm}`:family&&coffee?t(coffee.name):undefined;
 const productName=selectedTable&&variantName?`${selectedTable.name} · ${variantName}`:selectedTable?.name;
 const price=catalog?tableRetailPrice(draft.model,sizeValue,draft.diningShape,top,draft.glassFinish,draft.mushroomVariant,frontFinish):undefined;
 const unavailable=!!price&&'reason' in price&&price.unavailable===true;
 const size=dimensions&&{width:Math.round(dimensions[0]*1000),height:Math.round(dimensions[1]*1000),depth:Math.round(dimensions[2]*1000)};
 const details=size&&catalog&&(!allowTop||top)&&(!allowMetal||metal)&&(!separateFront||frontFinish)&&(!hasGlassShelf||shelfFinish)?tableSpecificationDetails(draft.model,size,draft.diningShape,top,draft.glassFinish,metal,
  !!price&&'priceInCents' in price,draft.mushroomVariant,frontFinish,shelfFinish):undefined;
 // Preserve the older CT-SET-CN-A key. The large Mushroom now uses its size to distinguish it from saved Ø800 items.
 const fingerprintSize=assetId==='ct-set-cn-a'?null:sizeValue;
 const fingerprint=JSON.stringify(['table',assetId,fingerprintSize,shape??null,top?.id,
  topKind==='glass'?draft.glassFinish:null,metal?.id,
  ...(separateFront?[front?.id,front?.kind==='glass'?frontDraft.glassFinish:null]:[]),
  ...(hasGlassShelf?[shelf?.id,shelfDraft.glassFinish]:[])]);
 const favorite=specification.items?.find(item=>item.fingerprint===fingerprint);
 const eklipseMoving=isEklipse&&settledEklipse!==openedEklipse;
 const photoAvailable=!!dimensions&&photoReady&&materialsReady&&!eklipseMoving&&(liftHeightMm===undefined||settledLiftHeight===liftHeightMm);
 const liftLabel=t(liftRaised?'Опустить стол':'Поднять стол');
 const liftHeightDescription=liftHeightMm===undefined?undefined:
  `${t(lift?.measureTo==='underside'?'Высота до столешницы':'Высота')} ${(liftHeightMm/10).toLocaleString(language)} ${t('см')}`;
 const priceInCents=price&&'priceInCents' in price?price.priceInCents:undefined;
 const euroPrice=priceInCents!==undefined?cabinetEuro.format(priceInCents/100):price?'Цена по запросу':'';
 async function photograph(){
  if(!capturePhoto.current||!dimensions||!bounds||!photoAvailable)throw Error('Дождитесь загрузки 3D-модели.');
  return capturePhoto.current(dimensions,1/Math.max(bounds.x,bounds.y,bounds.z));
 }
 async function prepareSpecification():Promise<CabinetSpecification>{
  if(unavailable)throw Error('Изготовление невозможно');
  if(!details||!size||!productName)throw Error('Дождитесь загрузки 3D-модели.');
  const photos=await photograph();
  return {
   scope:catalogSpecificationScope,fingerprint,createdAt:Date.now(),name:productName,
   size,modules:[],table:details,photos,price:euroPrice,priceInCents,
   priceNote:price&&'reason' in price?price.reason:undefined,
  };
 }
 function update(change:Partial<Draft>){setDraft(value=>({...value,...change}));setSaved(false);}
 function updateFinish(change:Partial<FinishDraft>){
  if(editShelf){
   update({shelfFinish:{glass:change.glass??shelfDraft.glass,glassFinish:change.glassFinish??shelfDraft.glassFinish}});
  }else if(editFront){
   update({frontFinish:{...frontDraft,...change}});
  }else update(change);
 }
 function changeTopSize(sizeMm:number){
  if(roundModel)update({roundDiningDiameters:{...draft.roundDiningDiameters,[roundModel]:sizeMm}});
  else update({diningWidthMm:sizeMm});
 }
 function chooseVariant(value:string){
  if(mushroom&&isMushroomVariant(value))update({mushroomVariant:value});
  const model=family?.models.find(variant=>variant===value);
  if(model&&model!==draft.model)update({model});
 }
 function toggleEklipse(){
  setDraft(current=>({...current,model:current.model===eklipseOpen?eklipseClosed:eklipseOpen}));
  setSaved(false);
 }
 function chooseModel(card:TableCardId){
  const model=isCoffeeFamily(card)?coffeeFamilies[card].models[0]:card;
  const next=fixedDiningTable(model);
  const fallback:Draft=next?{...draft,model,diningWidthMm:savedSize(draft.diningWidthMm,next.width),
   diningShape:next.shapes.includes(draft.diningShape)?draft.diningShape:next.shapes[0],
   top:next.onlySixMmCeramic?'ceramic':draft.top}:{...draft,model};
  setDraft(readDraft(kind,modelDraftKey(card),fallback));
  setSaved(false);
 }
 function persistDraft(value:Draft){
  writeFurnitureDraft(modelDraftKey(coffeeFamilyFor(value.model)??value.model),value);
  writeFurnitureDraft(storageKey,value);
 }
 function save(){
  try{persistDraft(draft);setSaved(true);setError('');}
  catch{setError('Не удалось сохранить конфигурацию.');}
 }
 async function openOrder(){
  if(unavailable||openingOrder||!photoAvailable||!size||!details||!productName)return;
  setOpeningOrder(true);
  setError('');
  try{
   const {view}=await photograph();
   const {article,shape,support,factoryCode,finishes}=details;
   setOrder({photo:view,product:{
    name:productName,
    dimensions:[size.width,size.depth,size.height].map(value=>value.toLocaleString('ru-RU')).join(' × ')+' мм',
    finish:finishes.map(({material,article})=>[material,article].filter(Boolean).join(' · ')).join(' / '),
    article:factoryCode||article||support?.article,articleLabel:factoryCode?'Код комплектации Sonorous':article?'Артикул модели':'Артикул опоры',
    construction:[
     article&&`артикул модели ${article}`,
     shape?`Столешница ${shape.code} · ${shape.label}`:tableConfiguratorKinds[kind],
     support&&`опора ${support.name} (${support.article})`,
     factoryCode&&`код комплектации Sonorous ${factoryCode}`,
    ].filter(Boolean).join(' · '),
    price:priceInCents===undefined?euroPrice:(language==='ru'&&cabinetRubles(priceInCents,euroRate))||formatCabinetEuro(priceInCents,language),
   }});
  }catch(cause){
   setError(cause instanceof Error?cause.message:'Не удалось открыть форму заказа.');
  }finally{
   setOpeningOrder(false);
  }
 }
 const renderSample=(sample:CabinetSample)=><button key={sample.id} type="button" aria-pressed={sample.id===selectedSample?.id}
  onClick={()=>activePanel==='support'?update({metal:sample.id}):updateFinish({[selectedKind]:sample.id})}>
  <img src={sample.image} alt="" loading="lazy"/>
  <span>{sample.kind==='glass'?`${t(sample.label)} · ${glassCabinetArticle(sample.id,selectedFinish.glassFinish)}`:sample.kind==='metal'?`${t(sample.label)} · ${sample.id}`:t(sample.label)}</span>
 </button>;
 return <dialog ref={dialog} className="rd-furniture-surface-editor rd-cabinet-editor rd-table-editor" aria-label={categoryTitle} onCancel={event=>event.preventDefault()}>
  <FurnitureConfiguratorHeader productType={kind}
   saveAction={<button type="button" disabled={!source||!catalog} onClick={save}>{saved?t('Сохранено'):t('Сохранить')}</button>}
   inMyRoom={{ready:!!(photoAvailable&&size&&productName),capture:async()=>{
    if(!size||!productName)throw Error('Дождитесь загрузки 3D-модели.');
    return {name:`${productName} · NORR Møbler`,image:(await photograph()).view,size,
     description:details?.finishes.map(finish=>finish.material).filter(Boolean).join(' / ')};
   }}}
   onProductTypeChange={value=>window.top?.location.assign('/catalog/configurator/'+(cabinetConfiguratorOptions.find(option=>option.value===value)?.kind??value))}>
   <button type="button" onClick={()=>window.top?.location.assign('/catalog?type='+kind)}>{t("Назад в каталог")}</button>
   <CabinetFavorites items={specification.items} rate={euroRate} busy={specification.busy} onRemove={specification.remove} printCount={specification.savedProposalCount} onPrint={()=>void specification.print()}/>
  </FurnitureConfiguratorHeader>
  <div className="rd-cabinet-workspace">
   <aside className="rd-cabinet-sidebar">
    <nav className="rd-cabinet-tabs" aria-label={t("Настройки товара")}>
     {panels.filter(([id])=>id==='models'||(id==='top'?allowTop:allowMetal)).map(([id,label])=>
      <button type="button" key={id} aria-pressed={id===activePanel} onClick={()=>setPanel(id)}>
       {t(id==='top'?tabletopLabel:id==='support'&&kind==='shelving'?'Каркас':label)}
      </button>)}
    </nav>
    <div className="rd-cabinet-panel" key={activePanel}>
     {error?<p role="alert">{t(error)}</p>:specification.operation==='save'?<p role="status">{t("Добавляем в спецификацию…")}</p>
      :specification.operation==='print'?<p role="status">{t("Готовим PowerPoint…")}</p>:null}
     {activePanel==='models'?<section aria-label={categoryTitle}>
      <h3>{categoryTitle}</h3>
      {variantsInModels&&variantOptions&&<div className="rd-cabinet-finish-field">
       <span>{t(modelVariantLabel)}</span>
       <CabinetSelect label={t(modelVariantLabel)} value={draft.model}
        options={variantOptions} onChange={chooseVariant}/>
      </div>}
      <div className="rd-table-model-list">{modelCards.map(table=><button key={table.id} type="button" aria-pressed={table.id===cardId}
       onClick={()=>{if(table.id!==cardId)chooseModel(table.id);}}><span>{table.name}</span></button>)}</div>
     </section>:<section aria-label={t(activePanel==='top'?(separateFront?'Отделка':cladding?'Корпус и фасады':frameFinish?'Отделка рамы':'Отделка столешницы'):metalLabel)}>
      <h3>{t(activePanel==='top'?tabletopLabel:metalLabel)}</h3>
      {activePanel==='top'&&!frameFinish&&<>
       {separateFront&&<div className={hasGlassShelf?'rd-table-material-types rd-table-finish-targets':'rd-table-material-types'} role="group" aria-label={t('Выбор поверхности')}>
        {finishTargets.filter(([target])=>target!=='shelf'||hasGlassShelf).map(([target,label])=><button key={target} type="button" aria-pressed={target===activeFinishTarget}
         onClick={()=>setFinishTarget(target)}>{t(label)}</button>)}
       </div>}
       {isOklahoma?<div className="rd-cabinet-finish-field">
        <span>{t("Диаметр столешницы")}</span>
        <CabinetSelect label={t("Диаметр столешницы")} value={String(diameterMm)} options={oklahomaDiameterOptions}
         onChange={value=>update({oklahomaDiameterMm:Number(value)})}/>
       </div>:variantOptions?<div className="rd-cabinet-finish-field">
        <span>{t("Вариант стола")}</span>
        <CabinetSelect label={t("Вариант стола")} value={mushroom?draft.mushroomVariant:draft.model} options={variantOptions}
         onChange={chooseVariant}/>
       </div>:sizeRange&&sizeValue!==undefined&&<FurnitureTableSize
        label={dining?'Ширина столешницы':'Диаметр столешницы'} sizes={sizeRange} value={sizeValue} onChange={changeTopSize}/>}
       {roundDining&&sizeRange?.min===sizeRange?.max&&<div className="rd-cabinet-finish-field">
        <span>{t("Диаметр столешницы")}</span><strong>{roundDiameter}{t(" мм · ")}{roundDining.article}</strong>
       </div>}
       {coffee&&!separateFront&&<div className="rd-cabinet-finish-field">
        {coffee.circular?<span>{t("Диаметр столешницы")}</span>:<span>{t("Размер столешницы")}</span>}
        <strong>{coffee.circular?coffee.widthMm:`${coffee.widthMm} × ${coffee.depthMm}`}{t(" мм · ")}{coffee.article}</strong>
       </div>}
       {dining&&<div className="rd-table-shapes" role="group" aria-label={t("Форма столешницы")}>
        {fixedTableShapes.filter(([code])=>dining.shapes.includes(code)).map(([code,name])=>
         <button key={code} type="button" aria-pressed={draft.diningShape===code}
          onClick={()=>update({diningShape:code})}><TabletopShapeIcon code={code}/><span>{code} · {t(name)}</span></button>)}
       </div>}
       {!editShelf&&<div className="rd-table-material-types">
        <button type="button" aria-pressed={selectedKind==='ceramic'} onClick={()=>updateFinish({top:'ceramic'})}>{t("Керамогранит")}</button>
        {!dining?.onlySixMmCeramic&&<button type="button" aria-pressed={selectedKind==='glass'} onClick={()=>updateFinish({top:'glass'})}>{t("Стекло")}</button>}
       </div>}
       {dining?.onlySixMmCeramic&&<p>{t("Только керамогранит толщиной 6 мм")}</p>}
       {selectedKind==='glass'&&<div className="rd-table-material-types" aria-label={t("Фактура стекла")}>
        <button type="button" aria-pressed={selectedFinish.glassFinish==='gloss'} onClick={()=>updateFinish({glassFinish:'gloss'})}>{t("Глянцевое")}</button>
        <button type="button" aria-pressed={selectedFinish.glassFinish==='matte'} onClick={()=>updateFinish({glassFinish:'matte'})}>{t("Матовое")}</button>
       </div>}
      </>}
      {activePanel==='top'&&selectedKind==='ceramic'
       ?ceramicGroups.map(({group,samples})=>samples.length>0&&<section key={group} className="rd-cabinet-ceramic-group">
        <h4>{t("Ценовая группа ")}{group}</h4>
        <div className="rd-furniture-texture-samples">{samples.map(renderSample)}</div>
       </section>)
       :<div className="rd-furniture-texture-samples" role="group" aria-label={t("Образцы отделки")}>{visibleSamples?.map(renderSample)}</div>}
     </section>}
    </div>
   </aside>
   <div className="rd-cabinet-viewport">
    <FurnitureViewTools product={kind==='dining_table'||kind==='coffee_table'?'стол':'товар'} showDimensions={showDimensions} canMeasure={!!size} onMeasure={()=>setShowDimensions(value=>!value)}
     selected={!!favorite} canFavorite={!!specification.items&&!specification.busy&&(!!favorite||!unavailable&&photoAvailable&&!!details)}
     onFavorite={()=>void specification.toggle(favorite,prepareSpecification)} count={specification.items?.length||0}>
     {size&&<p>{diameterMm===undefined&&!coffee?.circular?t(`Ширина ${size.width} мм · Глубина ${size.depth} мм`):t(`Диаметр ${diameterMm??size.width} мм`)}{t(" · Высота ")}{size.height}{t(" мм")}</p>}
    </FurnitureViewTools>
    {source&&bounds?<Canvas camera={{fov:33,position:[1.5,1.2,1.8]}} dpr={[1,1.5]}>
     <ambientLight intensity={1.25}/><directionalLight position={[3,5,2]} intensity={2}/>
     <Environment resolution={128}>
      {frameFinish&&<>
       <mesh><sphereGeometry args={[12,32,16]}/><meshBasicMaterial color="#a7b3bc" side={BackSide}/></mesh>
       <Lightformer intensity={1.8} position={[-2,2,5]} scale={[3,7,1]}/>
      </>}
      <Lightformer intensity={2} position={[0,3,1]} rotation={[Math.PI/2,0,0]} scale={[4,3,1]}/>
      <Lightformer intensity={1.2} position={[-3,1,2]} rotation={[0,Math.PI/2,0]} scale={[4,3,1]}/>
     </Environment>
     <TableScene source={source} bounds={bounds} resizeTopOnly={assetId==='mushroom-80'} top={top} front={front} shelf={shelf} metal={metal} gloss={glossyFinish(top,draft.glassFinish)}
      frontGloss={glossyFinish(front,frontDraft.glassFinish)} shelfGloss={shelfDraft.glassFinish==='gloss'} diameterMm={diameterMm} modelId={draft.model} heightMm={heightMm} measurements={showDimensions&&!eklipseMoving?dimensions:undefined}
      liftHeightMm={liftHeightMm} onLiftSettled={setSettledLiftHeight}
      motionControl={isEklipse?<TableMotionButton label={t(openedEklipse?'Сложить стол':'Разложить стол')}
       raised={openedEklipse} onToggle={toggleEklipse}/>
       :liftHeightDescription&&<TableMotionButton label={liftLabel} description={liftHeightDescription} raised={liftRaised}
        onToggle={()=>{setSettledLiftHeight(undefined);update({[liftDraftKey]:!liftRaised});}}/>}
      eklipse={isEklipse?{opened:openedEklipse,toggle:toggleEklipse,onSettled:setSettledEklipse}:undefined}
      widthMm={widthMm} nominalSize={kind==='coffee_table'&&!isEklipse?coffee:undefined} onMaterialsReady={setMaterialsReady} needsTop={allowTop} needsMetal={allowMetal} verticalFinish={frameFinish}/>
     <CabinetPhoto capture={capturePhoto} onReady={setPhotoReady}/>
    </Canvas>:<div className="rd-table-model-status" role={assetError?'alert':'status'}>{t(assetError)||t('Загружаем 3D-модель…')}</div>}
    <CabinetPriceFooter price={price} rate={euroRate} opening={openingOrder} disabled={!photoAvailable||!details}
     onOrder={()=>void openOrder()}/>
   </div>
  </div>
  {order&&<CabinetOrder product={order.product} photo={order.photo} onClose={()=>setOrder(null)}/>}
 </dialog>;
}
