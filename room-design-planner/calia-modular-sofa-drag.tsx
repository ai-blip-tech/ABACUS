import {useLayoutEffect,useRef,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Color,MathUtils,Plane,Raycaster,Vector2,Vector3,type Group,type MeshStandardMaterial,type Object3D} from 'three';
import type {ModularSofaDefinition} from '../lib/calia-modular-sofas';
import {modularSofaDragPosition,modularSofaModuleCenter,modularSofaTableMounts,sameModularSofaPosition,type ModularSofaDragPosition,type ModularSofaTableMount,type ModularSofaLayout,type ModularSofaPosition} from './calia-modular-sofa-layout';

export type ModularSofaSelectedSurface='armrest-cover'|'armrest-ceramic';

export type CaliaModularSofaInteraction={
 sofa:ModularSofaDefinition;
 layout:ModularSofaLayout;
 selected?:string;
 onSelect:(id:string|undefined,surface?:ModularSofaSelectedSurface)=>void;
 onPlace:(id:string,target:ModularSofaDragPosition)=>void;
};
export type CaliaOrbitRef=RefObject<{enabled:boolean;target:Vector3;update:()=>void}|null>;
const dockGlow=new Color('#31a864');
const vertical=new Vector3(0,1,0);
type Magnet={cursor:Vector2;grip:Vector2};

function nearMagnet(event:PointerEvent,{cursor,grip}:Magnet){
 const x=grip.x-cursor.x,y=grip.y-cursor.y;
 const dx=event.clientX-cursor.x,dy=event.clientY-cursor.y;
 const length=x*x+y*y;
 const along=length===0?0:MathUtils.clamp((dx*x+dy*y)/length,0,1);
 return Math.hypot(dx-x*along,dy-y*along)<=34;
}

function setTableMount(group:Object3D,mount?:ModularSofaTableMount){
 group.position.y=mount?.elevation??0;
 for(const side of ['left','right'] as const){
  const bracket=group.getObjectByName('saloni-table-bracket-'+side);
  if(bracket)bracket.visible=mount?.[side]??false;
 }
}

export function CaliaModularSofaDrag({object,materials,interaction,controls,seatGlow,onMoving}:{
 object:Group;materials:readonly (MeshStandardMaterial|readonly MeshStandardMaterial[])[];
 interaction:CaliaModularSofaInteraction;controls:CaliaOrbitRef;seatGlow:Color;onMoving:(moving:boolean)=>void;
}){
 const {camera,gl,invalidate}=useThree();
 const canvas=gl.domElement;
 const latest=useRef(interaction);
 latest.current=interaction;
 const syncSelection=useRef<(id:string|undefined)=>void>(undefined);
 const muted=useRef<string>(undefined);
 const preparedDrop=useRef<ModularSofaDragPosition>(undefined);
 const visibleDrop=useRef<ModularSofaDragPosition>(undefined);
 const {layout}=interaction;
 useFrame(()=>{visibleDrop.current=preparedDrop.current;});

 useLayoutEffect(()=>{
  layout.parts.forEach((part,index)=>{
   const group=object.children[index];
   group.position.set(part.offset[0],part.elevation??0,part.offset[1]);
   const module=layout.modules[index];
   if(module.module.sideTable)setTableMount(group,layout.tableMounts.get(module.id));
   group.rotation.y=MathUtils.degToRad(part.rotationY??0);
  });
  object.updateWorldMatrix(true,true);
  invalidate();
 },[layout,object,invalidate]);

 useLayoutEffect(()=>{
  if(materials.length!==layout.modules.length)return;
  const viewport=canvas.ownerDocument.defaultView;
  if(!viewport)return;
  const pointer=new Vector2();
  const raycaster=new Raycaster();
  const plane=new Plane(vertical);
  const planeHit=new Vector3();
  let selected=-1;
  let drag:{
   pointerId:number;pointerType:string;group:Object3D;module:ModularSofaLayout['modules'][number];
   start:Vector3;gripOffset:Vector3;clientX:number;clientY:number;center:{x:number;z:number};
   origin:ModularSofaPosition;originalDock:boolean;leftOrigin:boolean;
   last?:ModularSofaDragPosition;magnet?:Magnet;moving:boolean;
   previewedRow:Set<string>;
  }|undefined;

  function pointAt(event:MouseEvent,captured=false){
   const bounds=canvas.getBoundingClientRect();
   pointer.set(2*(event.clientX-bounds.left)/bounds.width-1,1-2*(event.clientY-bounds.top)/bounds.height);
   const inside=Math.abs(pointer.x)<=1&&Math.abs(pointer.y)<=1;
   if(captured)pointer.clampScalar(-1,1);
   raycaster.setFromCamera(pointer,camera);
   return inside;
  }

  function hit(){
   const hit=raycaster.intersectObject(object,true)[0];
   if(!hit)return;
   let group=hit.object;
   while(group.parent&&group.parent!==object)group=group.parent;
   const {furnitureBackrest,furnitureMovingArmrest,furnitureArmrest}=hit.object.userData;
   return {index:object.children.indexOf(group),height:hit.point.y,mechanism:furnitureBackrest===true||furnitureMovingArmrest===true,
    surface:furnitureArmrest as ModularSofaSelectedSurface|undefined};
  }

  function highlight(index:number,color?:Color,intensity=0){
   const surface=materials[index];
   if(!surface)return;
   const list='emissive' in surface?[surface]:surface;
   for(const material of list){
    if(color)material.emissive.copy(color);
    material.emissiveIntensity=intensity;
   }
   invalidate();
  }

  function paintSelection(id:string|undefined){
   highlight(selected);
   selected=layout.modules.findIndex(item=>item.id===id);
   if(selected>=0&&muted.current!==id)highlight(selected,seatGlow,.27);
   canvas.style.cursor=selected>=0?'grab':'';
  }

  function clearSelection(){
   muted.current=undefined;
   paintSelection(undefined);
   latest.current.onSelect(undefined);
  }

  function showPosition(group:Object3D,module:ModularSofaLayout['modules'][number],position:ModularSofaPosition){
   const center=modularSofaModuleCenter({...module,origin:position,turn:position.turn});
   group.position.x=(center.x-layout.center.x)/1000;
   group.position.z=(center.z-layout.center.z)/1000;
   group.rotation.y=MathUtils.degToRad((module.module.assetYaw??0)-90*position.turn);
   group.updateWorldMatrix(true,true);
   invalidate();
  }

  function showRow(current:NonNullable<typeof drag>,target?:ModularSofaDragPosition){
   const positions=new Map(target?.row?.map(item=>[item.id,item.position]));
   for(const [index,module] of layout.modules.entries()){
    const position=positions.get(module.id);
    if(position||current.previewedRow.has(module.id)){
     showPosition(object.children[index],module,position??{...module.origin,turn:module.turn});
    }
   }
   current.previewedRow=new Set(positions.keys());
   if(!layout.modules.some(item=>item.module.sideTable))return;
   const modules=layout.modules.map(item=>{
    const moving=item.id===current.module.id;
    const position=moving?target?.position:positions.get(item.id);
    return position?{...item,origin:position,turn:position.turn,parked:moving?!target?.snapped:item.parked}:item;
   });
   const mounts=target?modularSofaTableMounts(modules):layout.tableMounts;
   modules.forEach((item,index)=>{
    if(!item.module.sideTable)return;
    const group=object.children[index];
    setTableMount(group,mounts.get(item.id));
    group.updateWorldMatrix(true,true);
   });
  }

  function catchMagnet(event:PointerEvent,current:NonNullable<typeof drag>,target:ModularSofaDragPosition):Magnet{
   const {group,gripOffset,module}=current;
   // Keep the lock while the pointer follows the grip from its free position to the snapped piece.
   const surface=gripOffset.clone().applyAxisAngle(vertical,(module.turn-target.position.turn)*Math.PI/2);
   const projected=surface.add(group.position).project(camera);
   const bounds=canvas.getBoundingClientRect();
   return {
    cursor:new Vector2(event.clientX,event.clientY),
    grip:new Vector2(bounds.left+(projected.x+1)*bounds.width/2,bounds.top+(1-projected.y)*bounds.height/2),
   };
  }

  function select(event:MouseEvent){
   if(event.button!==0 && !(event.type==='contextmenu' && ['gio-bubba-sofa','gio-multilove-sofa','gio-i-girovaghi-sofa'].includes(latest.current.sofa.id)))return;
   if(!pointAt(event))return;
   const picked=hit();
   if(!picked||picked.index<0){clearSelection();return;}
   muted.current=undefined;
   const id=layout.modules[picked.index].id;
   paintSelection(id);
   latest.current.onSelect(id,picked.surface);
   canvas.focus({preventScroll:true});
   event.preventDefault();
  }

  function start(event:PointerEvent){
   if(!event.isPrimary||event.button!==0||selected<0||!pointAt(event))return;
   const picked=hit();
   if(picked?.index!==selected){clearSelection();return;}
   if(picked.mechanism)return;
   plane.constant=-picked.height;
   if(!raycaster.ray.intersectPlane(plane,planeHit))return;
   const module=layout.modules[selected];
   const group=object.children[selected];
   const origin={...module.origin,turn:module.turn};
   const center=modularSofaModuleCenter(module);
   const initial=modularSofaDragPosition(layout,module.id,center);
   preparedDrop.current=visibleDrop.current=undefined;
   drag={pointerId:event.pointerId,pointerType:event.pointerType,group,module,origin,center,
    start:planeHit.clone(),gripOffset:planeHit.clone().sub(group.position),clientX:event.clientX,clientY:event.clientY,
    originalDock:!!initial?.snapped&&sameModularSofaPosition(initial.position,origin),leftOrigin:false,moving:false,previewedRow:new Set()};
   if(controls.current)controls.current.enabled=false;
   canvas.focus({preventScroll:true});
   canvas.setPointerCapture(event.pointerId);
   canvas.style.cursor='grabbing';
   event.preventDefault();
   event.stopImmediatePropagation();
  }

  function move(event:PointerEvent){
   const inside=pointAt(event,!!drag);
   if(!drag){
    canvas.style.cursor=inside&&selected>=0&&event.buttons===0&&hit()?.index===selected?'grab':'';
    return;
   }
   if(event.pointerId!==drag.pointerId||!raycaster.ray.intersectPlane(plane,planeHit))return;
   if(!drag.moving){
    if(Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<4)return;
    drag.moving=true;
    onMoving(true);
   }
   if(drag.magnet&&nearMagnet(event,drag.magnet))return;
   const point={
    x:drag.center.x+(planeHit.x-drag.start.x)*1000,z:drag.center.z+(planeHit.z-drag.start.z)*1000,
   };
   if(Math.hypot(point.x-drag.center.x,point.z-drag.center.z)>330)drag.leftOrigin=true;
   const target=modularSofaDragPosition(layout,drag.module.id,point,drag.last,drag.originalDock&&!drag.leftOrigin?drag.origin:undefined);
   if(!target)return;
   highlight(selected,target.snapped?dockGlow:undefined,target.snapped ? .42 : 0);
   const sameSnap=target.snapped&&drag.last?.snapped&&sameModularSofaPosition(target.position,drag.last.position);
   drag.last=target;
   preparedDrop.current=target;
   showPosition(drag.group,drag.module,target.position);
   showRow(drag,target);
   if(!target.snapped)drag.magnet=undefined;
   else if(!sameSnap||!drag.magnet)drag.magnet=catchMagnet(event,drag,target);
  }

  function finish(commit:boolean){
   const current=drag;
   if(!current)return;
   drag=undefined;
   // A late pointer event must not override the green position already drawn on screen.
   const shown=visibleDrop.current;
   const last=shown?.snapped?shown:current.last;
   preparedDrop.current=visibleDrop.current=undefined;
   if(canvas.hasPointerCapture(current.pointerId))canvas.releasePointerCapture(current.pointerId);
   if(controls.current)controls.current.enabled=true;
   canvas.style.cursor='grab';
   if(!current.moving)return;
   onMoving(false);
   muted.current=current.module.id;
   highlight(selected);
   const {module,origin}=current;
   const heldOriginal=current.originalDock&&!current.leftOrigin&&!last?.snapped;
   const dockingChanged=last?.snapped&&module.parked;
   if(commit&&last&&!heldOriginal&&(!sameModularSofaPosition(last.position,origin)||last.row?.length||dockingChanged)){
    latest.current.onPlace(module.id,last);
   }else{
    showPosition(current.group,module,origin);
    showRow(current);
   }
  }

  function track(event:PointerEvent){
   if(!drag){
    if(event.target===canvas)move(event);
    return;
   }
   if(event.pointerId!==drag.pointerId)return;
   // A WebView can deliver the first button-free move after a release without pointerup.
   if(drag.pointerType==='mouse'&&(event.buttons&1)===0)finish(true);
   else move(event);
  }

  function release(event:PointerEvent){
   if(event.pointerId===drag?.pointerId&&event.button===0)finish(true);
  }

  function releaseMouse(event:MouseEvent){
   if(drag?.pointerType==='mouse'&&event.button===0)finish(true);
  }

  function interrupted(event:PointerEvent){
   if(event.pointerId!==drag?.pointerId)return;
   if(event.type==='lostpointercapture'&&(event.buttons&1)!==0)return;
   // Keep an exact, visible joint if the browser ends the gesture without a normal release.
   finish(!!(visibleDrop.current?.snapped||drag.last?.snapped));
  }

  function blur(){
   finish(false);
  }

  function outside(event:PointerEvent){
   if(event.target!==canvas&&!drag&&selected>=0&&
    !(event.target instanceof Element&&event.target.closest('[data-calia-modular-controls]')))clearSelection();
  }

  function escape(event:KeyboardEvent){
   if(event.key!=='Escape'||!drag)return;
   event.preventDefault();
   event.stopPropagation();
   finish(false);
   clearSelection();
  }

  syncSelection.current=paintSelection;
  paintSelection(latest.current.selected);
  canvas.addEventListener('dblclick',select);
  canvas.addEventListener('contextmenu',select);
  canvas.addEventListener('pointerdown',start,true);
  canvas.addEventListener('pointercancel',interrupted);
  canvas.addEventListener('lostpointercapture',interrupted);
  canvas.addEventListener('keydown',escape);
  viewport.addEventListener('pointermove',track,true);
  viewport.addEventListener('pointerup',release,true);
  viewport.addEventListener('mouseup',releaseMouse,true);
  viewport.addEventListener('blur',blur);
  canvas.ownerDocument.addEventListener('pointerdown',outside,true);
  return()=>{
   finish(false);
   highlight(selected);
   canvas.style.cursor='';
   syncSelection.current=undefined;
   canvas.removeEventListener('dblclick',select);
   canvas.removeEventListener('contextmenu',select);
   canvas.removeEventListener('pointerdown',start,true);
   canvas.removeEventListener('pointercancel',interrupted);
   canvas.removeEventListener('lostpointercapture',interrupted);
   canvas.removeEventListener('keydown',escape);
   viewport.removeEventListener('pointermove',track,true);
   viewport.removeEventListener('pointerup',release,true);
   viewport.removeEventListener('mouseup',releaseMouse,true);
   viewport.removeEventListener('blur',blur);
   canvas.ownerDocument.removeEventListener('pointerdown',outside,true);
  };
 },[canvas,camera,controls,invalidate,layout,materials,object,onMoving,seatGlow]);
 useLayoutEffect(()=>{
  syncSelection.current?.(interaction.selected);
 },[interaction.selected]);
 return null;
}
