import {useFurnitureLanguage} from './furniture-language';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {Canvas,useFrame,useThree,type ThreeEvent} from '@react-three/fiber';
import {ContactShadows,Environment,Html,Lightformer,OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {TDSLoader} from 'three/addons/loaders/TDSLoader.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {prepareCaliaGeometry} from '../public/calia-configurator/calia-model-preparation.mjs';
import {applyCaliaUpholstery} from '../public/calia-configurator/calia-upholstery.mjs';
import {prepareContinuousSwatch} from '../public/calia-configurator/calia-texture.mjs';
import {caliaPreviewGeometryUrl} from '../lib/calia-preview-geometry.mjs';
import {CALIA_VARIANTS} from '../public/calia-configurator/calia-assets.mjs';
import type {CaliaFactoryPart} from '../lib/calia-armchairs';
import {CabinetDimensions} from './cabinet-dimensions';
import type {CaliaBaseFinish} from './calia-metal-finishes';
import {applyCaliaBaseFinish,loadCaliaWoodTexture} from './calia-wood-finish';
import {prepareElisirHeadrests} from './calia-elisir-headrests';
import {prepareCaliaAdjustableBackrests,type CaliaAdjustableBackrestModel} from './calia-adjustable-backrests';
import {prepareRomeoRelax} from './calia-romeo-relax';
import {prepareSkyline,type SkylineControl} from './calia-skyline';
import {prepareCaliaSlidingUpholstery,type CaliaSlidingSofa} from './calia-sliding-upholstery';
import {prepareTaylorRecliningSeats} from './calia-taylor-recliner-mesh';
import {moveTaylorSlidingSeat,prepareTaylorSlidingSeats,taylorSeatSides,type TaylorSeatSide} from './calia-taylor-sliding-seat-mesh';
import {prepareCaliaChairSwivel} from './calia-chair-swivel';
import {CabinetPhoto,type CaptureCabinet} from './cabinet-photo';
import {modularSofaModule} from '../lib/calia-modular-sofas';
import {modularSofaModelPart,type ModularSofaLayout} from './calia-modular-sofa-layout';
import {CaliaModularSofaDrag,type CaliaModularSofaInteraction,type CaliaOrbitRef} from './calia-modular-sofa-drag';

export const caliaAssetPath='/calia-configurator/assets/calia-test/';
export type CaliaChairAsset={file:string;depth:number;height:number;cameraDepth:number;cameraHeight:number;baseMaterials:string[];
 baseMeshes?:readonly string[];basePartHeight?:number;basePartBottomLimit?:number;ignoredMeshes?:readonly string[];
 accentMaterials?:readonly string[];accentMaterial?:{color:number;metalness:number;roughness:number};
 poseLabel?:string;
 adjustableBackrest?:{model:CaliaAdjustableBackrestModel|CaliaSlidingSofa|'romeo-relax'|'skyline';configuration:string};
 animatedRecliner?:boolean;
 product?:string;
 parts?:readonly CaliaFactoryPart[];
};
export type CaliaShape=keyof typeof CALIA_VARIANTS;
export type CaliaFabric={id:string;label:string;code:string;file:string;kind?:string;collection?:string;category?:string;standard?:boolean};
const buffers=new Map<string,{request:Promise<ArrayBuffer>;signal?:AbortSignal;ready?:true}>();
const textures=new Map<string,Promise<THREE.Texture>>();
const photoMounted=()=>{};

function modularControlsPosition(group:THREE.Object3D,camera:THREE.Camera,size:{width:number;height:number}):[number,number]{
 const anchor=new THREE.Vector3().setFromMatrixPosition(group.matrixWorld).project(camera);
 return [(anchor.x+1)*size.width/2,Math.max(30,(1-anchor.y)*size.height/2-44)];
}

export type TaylorSeatMotion={
 kind:'slide'|'recline';
 openDepth:number;
 activeSides:readonly TaylorSeatSide[];
 extended:Record<TaylorSeatSide,boolean>;
 onToggle:(side:TaylorSeatSide)=>void;
};
type SeatSide=TaylorSeatSide|'center';
const seatGlow=new THREE.Color('#b52b46');
function pointedSeat(event:ThreeEvent<PointerEvent|MouseEvent>):SeatSide|null{
 return event.intersections[0]?.object.userData.caliaSeatSide??null;
}

function modelBuffer(file:string,signal?:AbortSignal){
 const cached=buffers.get(file);
 if(cached&&!cached.signal?.aborted){buffers.delete(file);buffers.set(file,cached);return cached.request;}
 const path=file.includes('/')?'/calia-configurator/assets/'+file:caliaAssetPath+file;
 const request=fetch(path,signal?{signal,priority:'low'}:undefined).then(response=>{
  if(!response.ok)throw Error('Файл 3D-модели недоступен.');
  return response.arrayBuffer();
 }).then(bytes=>{
  if(buffers.get(file)?.request===request)buffers.set(file,{request,ready:true});
  return bytes;
 }).catch(error=>{if(buffers.get(file)?.request===request)buffers.delete(file);throw error;});
 buffers.set(file,{request,signal});
 if(buffers.size>12)buffers.delete(buffers.keys().next().value!);
 return request;
}

function disposeCaliaModel(root:THREE.Group|undefined){
 const materials=new Set<THREE.Material>();
 root?.traverse(node=>{
  if(node instanceof THREE.Mesh){
   node.geometry.dispose();
   for(const material of [node.material].flat())materials.add(material);
  }
 });
 materials.forEach(material=>material.dispose());
}

function fabricTexture(fabric:CaliaFabric){
 const url=fabric.file.startsWith('/')?fabric.file:caliaAssetPath+fabric.file;
 const cached=textures.get(url);
 if(cached){textures.delete(url);textures.set(url,cached);return cached;}
 const loading=new THREE.TextureLoader().loadAsync(url).then(texture=>{
  prepareContinuousSwatch(texture,fabric);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=texture.userData.caliaRepeatWeave ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping;
  texture.anisotropy=4;
  return texture;
 }).catch(error=>{textures.delete(url);throw error;});
 textures.set(url,loading);
 if(textures.size>16){
  const oldest=textures.keys().next().value!;
  void textures.get(oldest)?.then(texture=>texture.dispose()).catch(()=>{});
  textures.delete(oldest);
 }
 return loading;
}

function FurnitureModel({shape,width,mirrored,fabric,baseFinish,seatMotion,chair,onChairToggle,onReclinerToggle,animatedReclinerOpen,swivelAngle,onReady,onError,onPreviewReady,onReclinerSettled,
 assembly,modularParts,moduleFabrics,controls,onMoving}:{
 shape:CaliaShape;width:number;mirrored:boolean;fabric:CaliaFabric;baseFinish?:CaliaBaseFinish;
 chair?:CaliaChairAsset;onChairToggle?:()=>void;animatedReclinerOpen:boolean;swivelAngle?:number;
 onReclinerToggle?:(side:TaylorSeatSide)=>void;
 seatMotion?:TaylorSeatMotion;onReady:(ready:boolean)=>void;onError:(message:string)=>void;onPreviewReady?:(ready:boolean)=>void;
 assembly?:CaliaModularSofaInteraction;modularParts?:readonly CaliaFactoryPart[];moduleFabrics?:readonly CaliaFabric[];
 controls:CaliaOrbitRef;onMoving:(moving:boolean)=>void;onReclinerSettled?:()=>void;
}){
 const [object,setObject]=useState<THREE.Group|null>(null);
 const [preview,setPreview]=useState<THREE.Group|null>(null);
 const [finishedObject,setFinishedObject]=useState<THREE.Group>();
 const [modularFinish,setModularFinish]=useState<{object:THREE.Group;materials:THREE.MeshStandardMaterial[];fabrics:readonly CaliaFabric[]}>();
 const latestModularSofaFinish=useRef(modularFinish);
 const latestModularSofaFabrics=useRef(moduleFabrics);
 latestModularSofaFabrics.current=moduleFabrics;
 const fabricsKey=JSON.stringify(moduleFabrics?.map(sample=>sample.id));
 const modular=!!modularParts;
 const latestFabric=useRef(fabric);
 const latestBaseFinish=useRef(baseFinish);
 const chairUpholstery=useRef<THREE.MeshStandardMaterial|null>(null);
 const reclinerUpholstery=useRef<ReadonlyMap<TaylorSeatSide,THREE.MeshStandardMaterial>>(undefined);
 const independentRecliners=!!onReclinerToggle;
 const baseMaterial=useRef<THREE.MeshStandardMaterial|null>(null);
 const woodMap=useRef<{url:string;texture:THREE.Texture}|null>(null);
 const swivelPivot=useRef<THREE.Group|null>(null);
 const swivels=swivelAngle!==undefined;
 latestBaseFinish.current=baseFinish;
 latestFabric.current=fabric;
 const invalidate=useThree(state=>state.invalidate);
 const canvas=useThree(state=>state.gl.domElement);
 const interactiveSeats=useRef<{
  side:SeatSide;
  meshes:THREE.Mesh[];
  move:(progress:number)=>void;
  progress:number;
  toggled?:boolean;
 }[]>([]);
 const factoryBackrests=useRef<ReturnType<typeof prepareCaliaAdjustableBackrests>>([]);
 const raisedHeadrests=useRef(new Set<number>());
 const romeoRecliner=useRef<ReturnType<typeof prepareRomeoRelax>['recliner']>(undefined);
 const reclinerProgress=useRef(0);
 const skylineControls=useRef<SkylineControl[]>([]);
 const backrest=chair?.adjustableBackrest;
 const headrestConfiguration=backrest?.configuration;
 const previousHeadrestConfiguration=useRef(headrestConfiguration);
 const hovered=useRef<SeatSide|'chair'|number|null>(null);
 const pressed=useRef<SeatSide|null>(null);
 const headrests=!chair&&CALIA_VARIANTS[shape].product==='elisir';
 const motionKind=headrests?'headrest':seatMotion?.kind;
 const openDepth=seatMotion?.openDepth;
 function enabledSeat(event:ThreeEvent<PointerEvent|MouseEvent>){
  const side=pointedSeat(event);
  return side&&(headrests||(side!=='center'&&seatMotion?.activeSides.includes(side)))?side:null;
 }
 const reducedMotion=useRef(matchMedia('(prefers-reduced-motion: reduce)'));

 function highlight(target:SeatSide|'chair'|number|null){
  const previous=hovered.current;
  if(target===previous)return;
  hovered.current=target;
  canvas.style.cursor=target!==null?'pointer':'';
  const upholstery=chairUpholstery.current;
  if(upholstery&&(target==='chair'||previous==='chair')){
   upholstery.emissive.copy(seatGlow);
   upholstery.emissiveIntensity=target==='chair'?.27:0;
   invalidate();
  }
  if(independentRecliners){
   for(const [side,material] of reclinerUpholstery.current??[]){
    material.emissive.copy(seatGlow);
    material.emissiveIntensity=target===side?.27:0;
   }
   invalidate();
  }
 }

 useEffect(()=>{
  if(previousHeadrestConfiguration.current!==headrestConfiguration){
   raisedHeadrests.current.clear();
   previousHeadrestConfiguration.current=headrestConfiguration;
  }
  let active=true;
  let prepared:THREE.Group|undefined;
  let previewGeometry:THREE.Group|undefined;
  let frame=0;
  const controller=new AbortController();
  const parts=modularParts??chair?.parts;
  const files=parts?.map(part=>part.file)??[chair?.file??CALIA_VARIANTS[shape].file];
  const pilotUrl=!parts&&chair&&document.documentElement.dataset.caliaPreview3d==='1'&&caliaPreviewGeometryUrl(files[0]);
  const previewUrl=buffers.get(files[0])?.ready?undefined:pilotUrl;
  onError('');
  onPreviewReady?.(false);
  setObject(null);
  setPreview(null);
  setFinishedObject(undefined);
  baseMaterial.current=null;
  onReady(false);
  if(pilotUrl)canvas.dataset.caliaModelStage='loading';

  async function loadDetails(){
   const loaded=await Promise.all(files.map(file=>modelBuffer(file,pilotUrl?controller.signal:undefined)));
   if(!active)return;
   const loader={...THREE,TDSLoader,mergeVertices};
   if(parts){
    prepared=new THREE.Group();
    parts.forEach((part,index)=>{
     const [partWidth,depth,height]=part.dimensions.map(value=>value/10);
     const group=prepareCaliaGeometry(loaded[index],shape,partWidth,!!part.mirrored,loader,{
      ...part,widths:[partWidth],defaultWidth:partWidth,depth,height,product:'armchair',
     }) as THREE.Group;
     group.position.set(part.offset[0],part.elevation??0,part.offset[1]);
     group.rotation.y=THREE.MathUtils.degToRad(part.rotationY??0);
     if(part.moves)group.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      if(independentRecliners)node.userData.caliaSeatSide=index===0?'left':'right';
      else node.userData.caliaMovingPart=true;
     });
     prepared!.add(group);
    });
   }else{
    const custom=chair&&{...chair,widths:[width],defaultWidth:width,product:'armchair'};
    prepared=prepareCaliaGeometry(loaded[0],shape,width,mirrored,loader,custom) as THREE.Group;
   }
   if(motionKind==='slide'&&openDepth){
    const travel=openDepth-CALIA_VARIANTS[shape].depth/100;
    interactiveSeats.current=prepareTaylorSlidingSeats(prepared,travel).map((seat,index)=>({
     side:taylorSeatSides[index],meshes:[seat.mesh],progress:0,
     move:progress=>moveTaylorSlidingSeat(seat,progress*travel),
    }));
   }else if(motionKind==='recline'&&openDepth){
    interactiveSeats.current=prepareTaylorRecliningSeats(prepared,openDepth).map(seat=>({...seat,progress:0}));
   }else if(motionKind==='headrest'){
    interactiveSeats.current=prepareElisirHeadrests(prepared).map(seat=>({...seat,progress:0,toggled:false}));
   }
   if(backrest){
    if(backrest.model==='romeo-relax'){
     const romeo=prepareRomeoRelax(prepared,!!chair?.animatedRecliner);
     factoryBackrests.current=romeo.backrests;
     romeoRecliner.current=romeo.recliner;
    }else if(backrest.model==='skyline')skylineControls.current=prepareSkyline(prepared);
    else if(backrest.model==='sommier'||backrest.model==='toby-wing'){
     factoryBackrests.current=prepareCaliaSlidingUpholstery(prepared,backrest.model,parts);
    }else factoryBackrests.current=prepareCaliaAdjustableBackrests(prepared,backrest.model,parts);
    for(const rest of factoryBackrests.current){
     if(!raisedHeadrests.current.has(rest.id))continue;
     rest.progress=1;
     rest.move(1);
    }
   }
   if(swivels)swivelPivot.current=prepareCaliaChairSwivel(prepared);
   setObject(prepared);
  }
  function startDetails(){
   void loadDetails().catch(()=>{if(active)onError('Не удалось загрузить 3D-модель.');});
  }
  if(previewUrl){
   const bytes=fetch(previewUrl,{signal:controller.signal}).then(response=>{
    if(!response.ok)throw Error('Не удалось загрузить предпросмотр 3D-модели.');
    return response.arrayBuffer();
   });
   void Promise.all([bytes,import('./calia-preview-geometry')]).then(([data,{parseCaliaPreviewGeometry}])=>parseCaliaPreviewGeometry(data)).then(group=>{
    if(!active){disposeCaliaModel(group);return;}
    previewGeometry=group;
    if(mirrored)group.scale.x=-1;
    let drawn=false;
    group.traverse(node=>{
     if(!(node instanceof THREE.Mesh))return;
     node.onAfterRender=renderer=>{
      if(drawn||renderer.getRenderTarget())return;
      drawn=true;
      frame=requestAnimationFrame(()=>{
       if(!active)return;
       canvas.dataset.caliaModelStage='preview';
       onPreviewReady?.(true);
       startDetails();
      });
     };
    });
    setPreview(group);
   }).catch(()=>{if(active)startDetails();});
  }else startDetails();
  return ()=>{
   active=false;
   controller.abort();
   cancelAnimationFrame(frame);
   delete canvas.dataset.caliaModelStage;
   disposeCaliaModel(previewGeometry);
   interactiveSeats.current=[];
   factoryBackrests.current=[];
   skylineControls.current=[];
   romeoRecliner.current=undefined;
   reclinerProgress.current=0;
   swivelPivot.current=null;
   pressed.current=null;
   hovered.current=null;
   chairUpholstery.current=null;
   reclinerUpholstery.current=undefined;
   canvas.style.cursor='';
   disposeCaliaModel(prepared);
  };
 },[shape,width,mirrored,motionKind,openDepth,chair,modularParts,backrest,headrestConfiguration,swivels,independentRecliners,canvas,onReady,onError,onPreviewReady]);

 useEffect(()=>{
  if(!object)return;
  onReady(false);
  onError('');
  let active=true;
  if(modular){
   const requested=latestModularSofaFabrics.current??object.children.map(()=>fabric);
   if(requested.length!==object.children.length)return;
   const previous=latestModularSofaFinish.current;
   const textures=object.children.map((_,index)=>previous?.object===object&&previous.fabrics[index]===requested[index]
    ?null:fabricTexture(requested[index]));
   Promise.all(textures).then(resolved=>{
    if(!active)return;
    const materials=object.children.map((group,index)=>resolved[index]
     ?applyCaliaUpholstery(THREE,group,resolved[index],requested[index],latestBaseFinish.current?.material)[0]
     :previous!.materials[index]);
    const finish={object,materials,fabrics:requested};
    latestModularSofaFinish.current=finish;
    setModularFinish(finish);
    onReady(true);
    invalidate();
   }).catch(()=>{if(active)onError('Не удалось загрузить обивку.');});
   return()=>{active=false;};
  }
  fabricTexture(fabric).then(texture=>{
   if(!active||latestFabric.current!==fabric)return;
   const finish=latestBaseFinish.current;
   const [upholstery,base,movingUpholstery,seatMaterials]=applyCaliaUpholstery(THREE,object,texture,fabric,finish?.material);
   if(independentRecliners)reclinerUpholstery.current=seatMaterials;
   if(chair?.poseLabel){
    const interactiveUpholstery=movingUpholstery??upholstery;
    chairUpholstery.current=interactiveUpholstery;
    if(hovered.current==='chair'){
     interactiveUpholstery.emissive.copy(seatGlow);
     interactiveUpholstery.emissiveIntensity=.27;
    }
   }
   baseMaterial.current=base;
   const wood=woodMap.current;
   if(finish&&wood&&wood.url===finish.woodTexture)applyCaliaBaseFinish(base,finish,wood.texture);
   setFinishedObject(object);
   canvas.dataset.caliaAppliedFabric = fabric.id;
   if(canvas.dataset.caliaModelStage)canvas.dataset.caliaModelStage='full';
   onReady(true);
   invalidate();
  }).catch(()=>{if(active)onError('Не удалось загрузить обивку.');});
  return()=>{active=false;};
 },[object,fabric,fabricsKey,chair?.poseLabel,modular,independentRecliners,onReady,onError,invalidate,canvas]);

 useLayoutEffect(()=>{
  if(!baseFinish)return;
  const url=baseFinish.woodTexture;
  const texture=woodMap.current?.url===url?woodMap.current?.texture:null;
  if(baseMaterial.current)applyCaliaBaseFinish(baseMaterial.current,baseFinish,texture??null);
  invalidate();
  if(!url||texture)return;
  let active=true;
  loadCaliaWoodTexture(url).then(texture=>{
   if(!active)return;
   woodMap.current={url,texture};
   if(baseMaterial.current)applyCaliaBaseFinish(baseMaterial.current,baseFinish,texture);
   invalidate();
  }).catch(()=>{/* Keep the finish color if its swatch is temporarily unavailable. */});
  return()=>{active=false;};
 },[baseFinish,invalidate]);

 useFrame((_,delta)=>{
  const pivot=swivelPivot.current;
  if(pivot&&swivelAngle!==undefined){
   pivot.rotation.y=reducedMotion.current.matches?swivelAngle:THREE.MathUtils.damp(pivot.rotation.y,swivelAngle,9,delta);
  }
  const reclinerTarget=animatedReclinerOpen?1:0;
  if(romeoRecliner.current&&reclinerProgress.current!==reclinerTarget){
   reclinerProgress.current=reducedMotion.current.matches?reclinerTarget:reclinerProgress.current+
    THREE.MathUtils.clamp(reclinerTarget-reclinerProgress.current,-delta/1.05,delta/1.05);
   romeoRecliner.current.move(THREE.MathUtils.smoothstep(reclinerProgress.current,0,1));
   if(reclinerProgress.current===reclinerTarget)onReclinerSettled?.();
  }
  for(const rest of factoryBackrests.current){
   const target=raisedHeadrests.current.has(rest.id)?1:0;
   if(rest.progress!==target){
    rest.progress=reducedMotion.current.matches?target:rest.progress+THREE.MathUtils.clamp(target-rest.progress,-delta/.35,delta/.35);
    const progress=THREE.MathUtils.smoothstep(rest.progress,0,1);
    rest.move(progress);
   }
   const material=rest.meshes[0]?.material;
   if(material instanceof THREE.MeshStandardMaterial){
    material.emissive.copy(seatGlow);
    material.emissiveIntensity=hovered.current===rest.id?.27:0;
   }
  }
  for(const part of skylineControls.current){
   // Armrests cycle through the two independent adjustments in both positions.
   const travelTarget=part.kind==='arm'?Number(part.state===1||part.state===2):part.state;
   const tiltTarget=Number(part.kind==='arm'&&part.state>=2);
   if(part.travel!==travelTarget||part.tilt!==tiltTarget){
    const step=(current:number,target:number)=>reducedMotion.current.matches?target:
     current+THREE.MathUtils.clamp(target-current,-delta/.48,delta/.48);
    part.travel=step(part.travel,travelTarget);
    part.tilt=step(part.tilt,tiltTarget);
    part.move(THREE.MathUtils.smoothstep(part.travel,0,1),THREE.MathUtils.smoothstep(part.tilt,0,1));
   }
   const material=part.meshes[0]?.material;
   if(material instanceof THREE.MeshStandardMaterial){
    material.emissive.copy(seatGlow);
    material.emissiveIntensity=hovered.current===part.id?.27:0;
   }
  }
  for(const seat of interactiveSeats.current){
   const active=headrests?seat.toggled:seat.side!=='center'&&seatMotion?.extended[seat.side];
   const target=active?1:0;
   if(seat.progress!==target){
    if(reducedMotion.current.matches||Math.abs(seat.progress-target)<.001)seat.progress=target;
    else if(headrests)seat.progress+=THREE.MathUtils.clamp(target-seat.progress,-delta/.38,delta/.38);
    else seat.progress=THREE.MathUtils.damp(seat.progress,target,motionKind==='slide'?14:8,delta);
    seat.move(headrests?THREE.MathUtils.smoothstep(seat.progress,0,1):seat.progress);
   }
   for(const mesh of seat.meshes){
    const material=mesh.material;
    if(material instanceof THREE.MeshStandardMaterial){
     material.emissive.copy(seatGlow);
     material.emissiveIntensity=hovered.current===seat.side?.27:0;
    }
   }
  }
 });

 if(preview&&(!object||finishedObject!==object))return <primitive object={preview}/>;
 if(!object)return null;
 if(assembly){
  if(object.children.length!==assembly.layout.modules.length)return null;
  return <>
   <primitive object={object}/>
   {modularFinish?.object===object&&<CaliaModularSofaDrag object={object} materials={modularFinish.materials} interaction={assembly}
    controls={controls} seatGlow={seatGlow} onMoving={onMoving}/>}
  </>;
 }
 const movablePartOnly=!!chair?.animatedRecliner||(chair?.parts?.some(part=>part.moves)??false);
 const interactiveBackrests=!!headrestConfiguration;
 const localizedInteraction=!!chair?.poseLabel||interactiveBackrests;
 function chairTarget(event:ThreeEvent<MouseEvent|PointerEvent>){
  const hit=event.intersections[0]?.object.userData;
  if(typeof hit?.caliaHeadrest==='number')return hit.caliaHeadrest;
  if(independentRecliners&&(hit?.caliaSeatSide==='left'||hit?.caliaSeatSide==='right'))return hit.caliaSeatSide as TaylorSeatSide;
  return onChairToggle&&(!movablePartOnly||hit?.caliaMovingPart)?'chair':null;
 }
 if(onChairToggle||independentRecliners||interactiveBackrests)return <primitive object={object}
  onPointerOver={()=>{if(!localizedInteraction)canvas.style.cursor='pointer';}}
  onPointerMove={localizedInteraction?(event:ThreeEvent<PointerEvent>)=>{
   highlight(event.pointerType==='mouse'&&!event.buttons?chairTarget(event):null);
  }:undefined}
  onPointerDown={localizedInteraction?()=>highlight(null):undefined}
  onPointerCancel={localizedInteraction?()=>highlight(null):undefined}
  onPointerOut={()=>{if(localizedInteraction)highlight(null);else canvas.style.cursor='';}}
  onClick={(event:ThreeEvent<MouseEvent>)=>{
   if(event.button!==0||event.delta>4)return;
   const target=chairTarget(event);
   if(target===null)return;
   event.stopPropagation();
   if(target==='chair')onChairToggle?.();
   else if(target==='left'||target==='right')onReclinerToggle?.(target);
   else{
    const skyline=skylineControls.current.find(part=>part.id===target);
    if(skyline)skyline.state=(skyline.state+1)%(skyline.kind==='arm'?4:2);
    else if(!raisedHeadrests.current.delete(target))raisedHeadrests.current.add(target);
   }
   if(localizedInteraction)highlight(target);
  }}/>;
 if(!motionKind)return <primitive object={object}/>;
 return <primitive object={object}
  onPointerMove={(event:ThreeEvent<PointerEvent>)=>{
   highlight(event.pointerType==='mouse'&&!event.buttons?enabledSeat(event):null);
   event.stopPropagation();
  }}
  onPointerOut={()=>highlight(null)}
  onPointerDown={(event:ThreeEvent<PointerEvent>)=>{
   pressed.current=event.button===0?enabledSeat(event):null;
   if(event.button===0)highlight(null);
   event.stopPropagation();
  }}
  onPointerCancel={()=>{pressed.current=null;highlight(null);}}
  onClick={(event:ThreeEvent<MouseEvent>)=>{
   const side=enabledSeat(event);
   if(event.button===0&&event.delta<=4&&side&&side===pressed.current){
    if(headrests){
     const seat=interactiveSeats.current.find(candidate=>candidate.side===side);
     if(seat)seat.toggled=!seat.toggled;
    }else if(side!=='center')seatMotion?.onToggle(side);
   }
   pressed.current=null;
   event.stopPropagation();
  }}
 />;
}

function CaliaCamera({dimensions,mobile,controls,center,geometryKey,assemblyLabel}:{
 dimensions:[number,number,number];mobile:boolean;controls:CaliaOrbitRef;
 center?:ModularSofaLayout['center'];geometryKey:string;assemblyLabel?:string;
}){
 const {camera,size,gl}=useThree();
 const {t}=useFurnitureLanguage();
 const [width,height,depth]=dimensions;
 const setOrbit=useCallback((instance:CaliaOrbitRef['current'])=>{controls.current=instance;},[controls]);
 const frameKey=[geometryKey,size.width,size.height,mobile].join(':');
 const framed=useRef<{key:string;center:ModularSofaLayout['center']}>(undefined);
 const editable=!!center;
 useLayoutEffect(()=>{
  if(!editable)return;
  const canvas=gl.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',t(`3D-сборка ${assemblyLabel}`));
  return()=>{
   canvas.removeAttribute('tabindex');
   canvas.removeAttribute('aria-label');
  };
 },[editable,gl,assemblyLabel,t]);
 useLayoutEffect(()=>{
  if(!(camera instanceof THREE.PerspectiveCamera))return;
  const vertical=camera.fov*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*size.width/Math.max(1,size.height));
  const distance=new THREE.Vector3(width,height,depth).length()*(mobile?.51:.43)/Math.sin(Math.min(vertical,horizontal)/2);
  const target=new THREE.Vector3(0,height*.45,0);
  const orbit=controls.current;
  const before=framed.current;
  framed.current=center?{key:frameKey,center}:undefined;
  const direction=new THREE.Vector3(1,.62,1.75);
  if(center&&before?.key===frameKey&&orbit){
   // Keep the view steady as the centered sofa model updates after the drop.
   const delta=new THREE.Vector3((before.center.x-center.x)/1000,0,(before.center.z-center.z)/1000);
   camera.position.add(delta);
   orbit.target.add(delta);
   orbit.update();
   camera.updateMatrixWorld();
   const point=new THREE.Vector3();
   const visible=[-width/2,width/2].every(x=>[0,height].every(y=>[-depth/2,depth/2].every(z=>{
    point.set(x,y,z).project(camera);
    return Math.abs(point.x)<.98&&Math.abs(point.y)<.98&&Math.abs(point.z)<1;
   })));
   if(visible)return;
   direction.copy(camera.position).sub(orbit.target);
  }
  camera.position.copy(direction.setLength(distance)).add(target);
  camera.lookAt(target);
  orbit?.target.copy(target);
  orbit?.update();
 },[width,height,depth,camera,size.width,size.height,mobile,center,frameKey,controls]);
 return <OrbitControls ref={setOrbit} target={center?undefined:[0,height*.45,0]} minDistance={.55} maxDistance={12} enablePan={!!center} maxPolarAngle={Math.PI*.52}/>;
}

export function CaliaScene({shape,width,mirrored,fabric,baseFinish,seatMotion,chair,onChairToggle,onReclinerToggle,swivelAngle,measurements,capture,onReady,onError,onPreviewReady,
 assembly,moduleFabrics,onModuleUpholstery,onModuleRemove}:{
 shape:CaliaShape;width:number;mirrored:boolean;fabric:CaliaFabric;baseFinish?:CaliaBaseFinish;measurements:boolean;
 chair?:CaliaChairAsset;onChairToggle?:()=>void;swivelAngle?:number;
 onReclinerToggle?:(side:TaylorSeatSide)=>void;
 seatMotion?:TaylorSeatMotion;capture:RefObject<CaptureCabinet|null>;onReady:(ready:boolean)=>void;onError:(message:string)=>void;onPreviewReady?:(ready:boolean)=>void;
 assembly?:CaliaModularSofaInteraction;
 moduleFabrics?:readonly CaliaFabric[];
 onModuleUpholstery?:(id:string)=>void;
 onModuleRemove?:(id:string)=>void;
}){
 const {t}=useFurnitureLanguage();
 const controls=useRef<CaliaOrbitRef['current']>(null);
 const [moving,setMoving]=useState(false);
 const variant=chair??CALIA_VARIANTS[shape];
 const pilotPreview=chair&&!chair.parts&&document.documentElement.dataset.caliaPreview3d==='1'&&caliaPreviewGeometryUrl(chair.file);
 const [firstFrameDrawn,setFirstFrameDrawn]=useState(false);
 const [shadowRevision,setShadowRevision]=useState(0);
 const refreshReclinerShadow=useCallback(()=>setShadowRevision(revision=>revision+1),[]);
 const showDetailedLighting=!pilotPreview||firstFrameDrawn;
 const markPreview=useCallback((ready:boolean)=>{
  if(ready)setFirstFrameDrawn(true);
  onPreviewReady?.(ready);
 },[onPreviewReady]);
 const markFinished=useCallback((ready:boolean)=>{
  if(ready)setFirstFrameDrawn(true);
  onReady(ready);
 },[onReady]);
 const configuration=chair?.adjustableBackrest?.configuration;
 const [localRecliner,setLocalRecliner]=useState<{configuration:string;open:boolean}|null>(null);
 const animatedReclinerOpen=!!chair?.animatedRecliner&&localRecliner?.configuration===configuration&&!!localRecliner?.open;
 const toggleChair=chair?.animatedRecliner&&configuration
  ?()=>setLocalRecliner({configuration,open:!animatedReclinerOpen})
  :onChairToggle;
 useEffect(()=>setLocalRecliner(null),[configuration]);
 const geometryKey=chair?.parts?.map(part=>[part.file,part.offset.join(','),part.rotationY??0].join(':')).join('|')??chair?.file??shape;
 const modularSofa=assembly?.sofa;
 const moduleCodes=assembly?.layout.modules.map(module=>module.code).join(',');
 const modularParts=useMemo(()=>modularSofa&&moduleCodes?.split(',').map(code=>
  modularSofaModelPart(modularSofa,modularSofaModule(modularSofa,code)!)),[modularSofa,moduleCodes]);
 const dimensions:[number,number,number]=assembly?[assembly.layout.width/1000,assembly.layout.height/1000,assembly.layout.depth/1000]:
  [width/100,(chair?.cameraHeight??variant.height)/100,Math.max((chair?.cameraDepth??variant.depth)/100,seatMotion?.openDepth??0)];
 const selectedIndex=assembly?.layout.modules.findIndex(module=>module.id===assembly.selected)??-1;
 const selected=assembly?.layout.modules[selectedIndex];
 const selectionPart=assembly?.layout.parts[selectedIndex];
 return <Canvas camera={{fov:35,position:[2,1.5,3]}} dpr={[1,1.5]} fallback={<p>{t("Для просмотра 3D требуется WebGL.")}</p>}
  className={chair?.poseLabel?'rd-calia-interactive-model':undefined}
  role={chair?.poseLabel?'group':undefined} tabIndex={chair?.poseLabel?0:undefined}
  aria-label={onReclinerToggle?t('3D-модель дивана. Enter переключает левый реклайнер, Shift+Enter — правый.'):
   chair?.poseLabel?t(`3D-модель ${chair.product==='диван'?'дивана':'кресла'}. Enter или пробел переключает положение (${chair.poseLabel}).`):undefined}
  onKeyDown={chair?.poseLabel?event=>{
   if(event.repeat||(event.key!=='Enter'&&event.key!==' '))return;
   event.preventDefault();
   if(onReclinerToggle)onReclinerToggle(event.shiftKey?'right':'left');
   else toggleChair?.();
  }:undefined}>
  <ambientLight intensity={.95}/>
  <directionalLight position={[3,5,2]} intensity={1.5}/>
  {showDetailedLighting&&<Environment resolution={128}>
   <Lightformer intensity={2} position={[0,3,1]} rotation={[Math.PI/2,0,0]} scale={[4,3,1]}/>
   <Lightformer intensity={1.4} position={[-3,1,2]} rotation={[0,Math.PI/2,0]} scale={[4,3,1]}/>
  </Environment>}
  <FurnitureModel shape={shape} width={assembly?0:width} mirrored={mirrored} fabric={fabric} baseFinish={baseFinish} seatMotion={seatMotion}
   chair={assembly?undefined:chair} onChairToggle={toggleChair} onReclinerToggle={onReclinerToggle} animatedReclinerOpen={animatedReclinerOpen} swivelAngle={swivelAngle} onReady={markFinished} onError={onError} onPreviewReady={markPreview}
   onReclinerSettled={pilotPreview?refreshReclinerShadow:undefined} assembly={assembly} modularParts={modularParts} moduleFabrics={moduleFabrics} controls={controls} onMoving={setMoving}/>
  {!moving&&selected&&selectionPart&&onModuleUpholstery&&<Html center wrapperClass="rd-calia-modular-upholstery-overlay"
   position={[selectionPart.offset[0],selected.module.height/1000+.12,selectionPart.offset[1]]}
   calculatePosition={modularControlsPosition} zIndexRange={[15,10]}>
   <div className="rd-calia-modular-controls" data-calia-modular-controls onPointerDown={event=>event.stopPropagation()}>
    <button type="button" className="rd-calia-modular-upholstery" onClick={()=>onModuleUpholstery(selected.id)}>
     {selected.fabricId?t('Изменить обивку'):t('Добавить обивку')}
    </button>
    {onModuleRemove&&<button type="button" className="rd-calia-modular-remove"
     aria-label={t("Удалить модуль")} onClick={()=>onModuleRemove(selected.id)}>×</button>}
   </div>
  </Html>}
  {measurements&&<group name="cabinet-measurements"><CabinetDimensions dimensions={dimensions}/></group>}
  <CaliaCamera dimensions={dimensions} mobile={matchMedia('(max-width: 680px)').matches}
   controls={controls} center={assembly?.layout.center} geometryKey={moduleCodes??geometryKey} assemblyLabel={modularSofa?.label}/>
  {showDetailedLighting&&!moving&&<ContactShadows key={`${geometryKey}:${width}:${mirrored}:${seatMotion?.kind}:${shadowRevision}`} position={[0,-.004,0]} opacity={.23}
   scale={assembly?Math.max(5,...dimensions):5} blur={2.4} far={.65} frames={1}/>}
  <CabinetPhoto capture={capture} onReady={photoMounted}/>
 </Canvas>;
}
