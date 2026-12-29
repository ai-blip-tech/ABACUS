import {useCallback} from 'react';
import { defaultVisitor, type VisitorAppearance } from '../lib/planning-plan/visitor-appearance';
import {WalkAvatar} from './walk-avatar';
import {rememberWallCamera,type WallCameraHandoff} from './wall-camera-pose';
import type {WallWalkPose} from '../lib/wall-decoration/surfaces';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {useEditor} from '@pascal-app/editor';
import {useViewer} from '@pascal-app/viewer';
import {emitter,sceneRegistry,useScene} from '@pascal-app/core';
import {Box3,Group,Euler,Raycaster,Vector2,Vector3} from 'three';
import {eyeDragPosition} from './eye-furniture-drag.mjs';
import {EYE_HEIGHT,currentWalkPlan,findWalkStart,inside,walkable,walkStep} from './walkthrough-math.mjs';
export function WalkCamera({active,plan,onError,onPose,handoff,avatar,appearance=defaultVisitor,thirdPerson=false}:{appearance?:VisitorAppearance;avatar:React.RefObject<Group|null>;thirdPerson?:boolean;active:boolean;plan:any;onError:(error:string)=>void;onPose?:(pose:WallWalkPose)=>void;handoff?:WallCameraHandoff}){
 const lastInput=useRef(performance.now());
 const busy=useCallback(()=>{const s=motion.current;return !!(s?.drag||s?.keys.size||s?.held.size||s?.goal);},[]);
 const {camera,gl,invalidate,controls}=useThree(),motion=useRef<any>(null),collision=useRef<any>({});

 const walkSpeed=useRef(appearance.walkSpeed);
 useEffect(()=>{walkSpeed.current=appearance.walkSpeed;},[appearance.walkSpeed]);
 const ground=useMemo(()=>new Raycaster(new Vector3(),new Vector3(0,-1,0)),[]);
 useEffect(()=>{invalidate();},[thirdPerson,appearance,invalidate]);
 const reported=useRef<{time:number;pose:WallWalkPose}|null>(null),direction=useRef(new Vector3());
 const currentPlan=()=>{const nodes=useScene.getState().nodes;if(collision.current.nodes!==nodes||collision.current.source!==plan)collision.current={nodes,source:plan,plan:currentWalkPlan(plan,nodes)};return collision.current.plan;};
 const floorHeight=(p:number[])=>(plan.zones?.find((z:any)=>inside(p.map(n=>n*1000),z.polygon))?.elevation||0)/1000;
 useEffect(()=>{reported.current=null;if(!active)return;
  const fromWall=handoff?.current?.mode==='wall'?handoff.current:null;
  const position=fromWall?.position||camera.position,preferred=[position.x,position.z];
  const entryRoom=fromWall ? (fromWall.fromWalk ? undefined : fromWall.room) : plan.walkStartRoom;
  const start=findWalkStart(currentPlan(),!fromWall && entryRoom ? entryRoom.anchor.map((v:number)=>v/1000) : preferred,entryRoom);
  if(!start){onError(fromWall?.room?'В выбранном помещении нет свободного места для вида из глаз.':'Нет свободного участка пола для прогулки. Проверьте контур и мебель.');return;}
  const previous={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:(camera as any).fov,mode:useViewer.getState().cameraMode,target:new Vector3()};if((controls as any)?.getTarget)(controls as any).getTarget(previous.target);else previous.target.copy(camera.position).add(camera.getWorldDirection(new Vector3()).multiplyScalar(4));
  useViewer.getState().setCameraMode('perspective');useViewer.getState().setSelection({selectedIds:[]});useEditor.getState().setFirstPersonMode(true);
  const e=new Euler().setFromQuaternion(fromWall?.quaternion||camera.quaternion,'YXZ');
  const eyeHeight=fromWall&&start===preferred?position.y-floorHeight(start):EYE_HEIGHT;
  const s={position:start,yaw:e.y,pitch:fromWall?e.x:0,eyeHeight,keys:new Set<string>(),held:new Set<string>(),goal:null as number[]|null,drag:null as any};motion.current=s;
  camera.position.set(start[0],floorHeight(start)+eyeHeight,start[1]);
  camera.quaternion.setFromEuler(new Euler(s.pitch,s.yaw,0,'YXZ'));
  if('fov'in camera){(camera as any).clearViewOffset();(camera as any).fov=fromWall?.fov??70;(camera as any).updateProjectionMatrix();}
  camera.updateMatrixWorld();invalidate();const canvas=gl.domElement;canvas.tabIndex=0;canvas.focus({preventScroll:true});const oldTouch=canvas.style.touchAction,oldCursor=canvas.style.cursor;canvas.style.touchAction='none';canvas.style.cursor='default';
  const editable=(t:any)=>t?.closest?.('input,textarea,select,[contenteditable=true]');
  const move=(forward:number,right=0)=>{s.position=walkStep(s.position,[-Math.sin(s.yaw)*forward+Math.cos(s.yaw)*right,-Math.cos(s.yaw)*forward-Math.sin(s.yaw)*right],currentPlan());invalidate();};
  const sendItem=(type:string,data:any={})=>window.dispatchEvent(new CustomEvent('roomdesign:item-interaction',{detail:{type,...data}}));
  const furnitureAt=(event:PointerEvent)=>{const rect=canvas.getBoundingClientRect(),ray=new Raycaster(),point=new Vector3();ray.setFromCamera(new Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);ray.layers.enableAll();let obstruction=Infinity,best:any=null;for(const id of sceneRegistry.byType.wall){const root=sceneRegistry.nodes.get(id);if(root){const hits=ray.intersectObject(root,false);if(hits.length)obstruction=Math.min(obstruction,hits[0].distance);}}for(const id of sceneRegistry.byType.item){const node:any=useScene.getState().nodes[id],root=sceneRegistry.nodes.get(id);if(!root||!node||node.metadata?.column||node.asset?.attachTo||node.visible===false)continue;root.updateWorldMatrix(true,true);const size=node.asset.dimensions.map((v:number,i:number)=>v*node.scale[i]),box=new Box3(new Vector3(-size[0]/2,0,-size[2]/2),new Vector3(size[0]/2,size[1],size[2]/2)).applyMatrix4(root.matrixWorld);if(ray.ray.intersectBox(box,point)){const distance=point.distanceTo(ray.ray.origin);if(distance<obstruction+.02&&(!best||distance<best.distance))best={id,node,distance};}}return best;};
  const stop=(event:Event)=>{lastInput.current=performance.now();event.preventDefault();event.stopImmediatePropagation();};
  const down=(event:PointerEvent)=>{if(event.target!==canvas||event.button!==0&&event.pointerType!=='touch')return;if(document.documentElement.classList.contains('rd-phone-view')){stop(event);s.goal=null;s.drag={type:'look',id:event.pointerId,x:event.clientX,y:event.clientY,downX:event.clientX,downY:event.clientY};canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);return;}if(canvas.dataset.tileRegionDrawing==='true'){stop(event);s.drag={type:'tile-region',id:event.pointerId};canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);window.dispatchEvent(new CustomEvent('roomdesign:tile-region-pointer',{detail:{phase:'down',x:event.clientX,y:event.clientY}}));return;}if(canvas.dataset.tilePlacing==='true'){stop(event);canvas.focus({preventScroll:true});window.dispatchEvent(new CustomEvent('roomdesign:tile-tool-click',{detail:{x:event.clientX,y:event.clientY}}));return;}if(canvas.dataset.profileDrawing==='true'){stop(event);canvas.focus({preventScroll:true});window.dispatchEvent(new CustomEvent('roomdesign:profile-tool-click',{detail:{x:event.clientX,y:event.clientY}}));return;}if(canvas.dataset.mouldingDrawing==='true'){stop(event);canvas.focus({preventScroll:true});window.dispatchEvent(new CustomEvent('roomdesign:moulding-tool-click',{detail:{x:event.clientX,y:event.clientY}}));return;}stop(event);s.keys.clear();s.held.clear();s.goal=null;const hit=furnitureAt(event);if(hit){window.dispatchEvent(new CustomEvent('roomdesign:wall-finish-command',{detail:{action:'close'}}));s.drag={type:'item',id:event.pointerId,itemId:hit.id,x:event.clientX,y:event.clientY,position:[...hit.node.position],distance:hit.distance,yaw:s.yaw};sendItem('select',{id:hit.id});sendItem('dragging',{value:true});canvas.style.cursor='grabbing';}else{s.drag={type:'look',id:event.pointerId,x:event.clientX,y:event.clientY,downX:event.clientX,downY:event.clientY};useViewer.getState().setSelection({selectedIds:[]});canvas.style.cursor='default';}canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);};
  const drag=(event:PointerEvent)=>{if(s.drag?.type==='tile-region'){stop(event);window.dispatchEvent(new CustomEvent('roomdesign:tile-region-pointer',{detail:{phase:'move',x:event.clientX,y:event.clientY}}));return;}if(event.target===canvas&&canvas.dataset.tilePlacing==='true'){stop(event);canvas.style.cursor='crosshair';window.dispatchEvent(new CustomEvent('roomdesign:tile-tool-move',{detail:{x:event.clientX,y:event.clientY}}));return;}if(event.target===canvas&&canvas.dataset.profileDrawing==='true'){stop(event);canvas.style.cursor='crosshair';window.dispatchEvent(new CustomEvent('roomdesign:profile-tool-move',{detail:{x:event.clientX,y:event.clientY}}));return;}if(event.target===canvas&&canvas.dataset.mouldingDrawing==='true'){stop(event);canvas.style.cursor='crosshair';window.dispatchEvent(new CustomEvent('roomdesign:moulding-tool-move',{detail:{x:event.clientX,y:event.clientY}}));return;}if(!s.drag&&event.target===canvas&&canvas.dataset.tileRegionDrawing==='true'){canvas.style.cursor='crosshair';return;}if(!s.drag){if(event.target===canvas&&!event.buttons){stop(event);const hit=furnitureAt(event);sendItem('hover',{id:hit?.id||null});canvas.style.cursor=hit?'grab':'default';}return;}if(s.drag.id!==event.pointerId)return;stop(event);if(s.drag.type==='item'){const position=eyeDragPosition(s.drag.position,event.clientX-s.drag.x,event.clientY-s.drag.y,s.drag.yaw,s.drag.distance,(camera as any).fov||70,canvas.getBoundingClientRect().height);sendItem('move',{id:s.drag.itemId,position});invalidate();return;}s.yaw-=(event.clientX-s.drag.x)*.004;s.pitch=Math.max(-1.25,Math.min(1.25,s.pitch-(event.clientY-s.drag.y)*.004));s.drag.x=event.clientX;s.drag.y=event.clientY;invalidate();};
  const up=(event:PointerEvent)=>{if(s.drag?.type==='tile-region'){stop(event);window.dispatchEvent(new CustomEvent('roomdesign:tile-region-pointer',{detail:{phase:event.type==='pointercancel'?'cancel':'up',x:event.clientX,y:event.clientY}}));s.drag=null;if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);return;}if(s.drag?.id!==event.pointerId)return;stop(event);const d=s.drag;if(d.type==='look'&&!document.documentElement.classList.contains('rd-phone-view')&&Math.hypot(event.clientX-d.downX,event.clientY-d.downY)<5)window.dispatchEvent(new CustomEvent(document.documentElement.dataset.floorEditing==='true'?'roomdesign:floor-pick':'roomdesign:wall-pick',{detail:{x:event.clientX,y:event.clientY}}));s.drag=null;sendItem('dragging',{value:false});if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);canvas.style.cursor=d.type==='item'?'grab':'default';};
  const wheel=(event:WheelEvent)=>{event.preventDefault();event.stopImmediatePropagation();if(s.drag?.type==='item')return;s.goal=null;const factor=event.deltaMode===1?16:1;const pace=walkSpeed.current/defaultVisitor.walkSpeed;move(Math.max(-.5,Math.min(.5,-event.deltaY*factor*.004))*pace,Math.max(-.5,Math.min(.5,event.deltaX*factor*.004))*pace);};
  const keyDown=(event:KeyboardEvent)=>{if(event.key==='Shift'&&!editable(event.target)){s.keys.add(event.code);return;}if(editable(event.target)||event.ctrlKey||event.metaKey||event.altKey)return;if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(event.code||event.key)){event.preventDefault();event.stopImmediatePropagation();s.keys.add(event.code||event.key);s.goal=null;invalidate();}};
  const keyUp=(event:KeyboardEvent)=>s.keys.delete(event.code||event.key);
  const remoteKey=(event:any)=>{const {key,pressed}=event.detail||{};if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))return;if(pressed){s.keys.add(key);s.goal=null;invalidate();}else s.keys.delete(key);};const clear=()=>{const id=s.drag?.id;s.keys.clear();s.held.clear();s.goal=null;s.drag=null;sendItem('dragging',{value:false});if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);};
  const zoom=(event:any)=>{if('fov'in camera){const c:any=camera;c.fov=event.detail==='fit'?70:Math.max(35,Math.min(90,c.fov*(event.detail==='in'?1/1.15:1.15)));c.updateProjectionMatrix();invalidate();}};window.addEventListener('roomdesign:wall-zoom',zoom);const command=(event:any)=>{const {action,pressed}=event.detail||{};if(pressed)s.held.add(action);else s.held.delete(action);s.goal=null;invalidate();};
  window.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',drag,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);canvas.addEventListener('lostpointercapture',clear);canvas.addEventListener('wheel',wheel,{capture:true,passive:false});window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp,true);window.addEventListener('roomdesign:walk-key',remoteKey);window.addEventListener('blur',clear);window.addEventListener('roomdesign:cancel-item-gesture',clear);window.addEventListener('roomdesign:walk-control',command);window.dispatchEvent(new Event('roomdesign:walk-ready'));
  return()=>{window.removeEventListener('roomdesign:wall-zoom',zoom);motion.current=null;clear();canvas.style.touchAction=oldTouch;canvas.style.cursor=oldCursor;window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',drag,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',up,true);canvas.removeEventListener('lostpointercapture',clear);canvas.removeEventListener('wheel',wheel,true);window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp,true);window.removeEventListener('roomdesign:walk-key',remoteKey);window.removeEventListener('blur',clear);window.removeEventListener('roomdesign:cancel-item-gesture',clear);window.removeEventListener('roomdesign:walk-control',command);useEditor.getState().setFirstPersonMode(false);useViewer.getState().setCameraMode(previous.mode);if(!handoff){camera.position.copy(previous.position);camera.quaternion.copy(previous.quaternion);if('fov'in camera){(camera as any).fov=previous.fov;(camera as any).updateProjectionMatrix();}requestAnimationFrame(()=>emitter.emit('camera-controls:frame',{bounds:{min:previous.target.clone().addScalar(-1).toArray(),max:previous.target.clone().addScalar(1).toArray()},pose:{position:previous.position.toArray(),target:previous.target.toArray()}}));}invalidate();};
 },[active,plan,camera,gl,invalidate,handoff]);
 useFrame((_,delta)=>{const s=motion.current;if(!active||!s)return;if(s.drag?.type==='item'||useViewer.getState().inputDragging)return;const dt=Math.min(delta,.04),pressed=(action:string,...keys:string[])=>s.held.has(action)||keys.some(k=>s.keys.has(k));let f=Number(pressed('forward','KeyW','ArrowUp'))-Number(pressed('back','KeyS','ArrowDown')),r=Number(pressed('right','KeyD','ArrowRight'))-Number(pressed('left','KeyA','ArrowLeft'));const turn=Number(pressed('turnLeft','KeyQ'))-Number(pressed('turnRight','KeyE'));s.yaw+=turn*dt*1.2;
  const sprint=thirdPerson&&(s.keys.has('ShiftLeft')||s.keys.has('ShiftRight'));
  const speed=appearance.walkSpeed*(sprint?2.65/defaultVisitor.walkSpeed:1);
  let movement=[(-Math.sin(s.yaw)*f+Math.cos(s.yaw)*r)*dt*speed,(-Math.cos(s.yaw)*f-Math.sin(s.yaw)*r)*dt*speed];if(f&&r)movement=movement.map(n=>n/Math.SQRT2);
  if(s.goal){const dx=s.goal[0]-s.position[0],dz=s.goal[1]-s.position[1],d=Math.hypot(dx,dz),step=Math.min(dt*speed,d);if(d<.05)s.goal=null;else movement=[dx/d*step,dz/d*step];}
  const previous=s.position;const next=walkStep(previous,movement,currentPlan());if(s.goal&&Math.hypot(next[0]-s.position[0],next[1]-s.position[1])<.0001)s.goal=null;s.position=next;const elevation=floorHeight(next);
  camera.position.set(next[0],elevation+s.eyeHeight+(appearance.height-170)/100,next[1]);camera.quaternion.setFromEuler(new Euler(s.pitch,s.yaw,0,'YXZ'));camera.updateMatrixWorld();
  rememberWallCamera(handoff,camera,'eye',true);
  if(thirdPerson&&avatar.current){
    ground.ray.origin.set(next[0],elevation+.5,next[1]);
    const tileFloor=sceneRegistry.nodes.get('rd-floor-surfaces' as any);
    const finish=tileFloor&&ground.intersectObject(tileFloor,true)[0];
    const slab=sceneRegistry.nodes.get('slab_roomdesign' as any);
    const surface=slab&&ground.intersectObject(slab,true)[0];
    avatar.current.position.set(next[0],Math.max(elevation,finish?.point.y??elevation,surface?.point.y??elevation),next[1]);
    avatar.current.rotation.y=s.yaw;
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw);
    // Shorten the camera arm at the first obstacle, even when its far end is in another room.
    const dx=sin*appearance.cameraDistance+cos*.24,dz=cos*appearance.cameraDistance-sin*.24, walkPlan=currentPlan();
    const samples=Math.ceil(Math.hypot(dx,dz)/.045);
    let reach=0;
    for(let i=1;i<=samples;i++){
      const t=i/samples;
      if(!walkable([next[0]+dx*t,next[1]+dz*t],walkPlan))break;
      reach=t;
    }
    const ceiling=(plan.wallHeight||plan.walls?.[0]?.height||2700)/1000;
    const headroom=Math.max(1.65,ceiling-.13);
    camera.position.set(next[0]+dx*reach,elevation+Math.min(headroom,appearance.height/100+.16+reach*(.32-s.pitch*.5)),next[1]+dz*reach);
    const lead=.18+.22*reach;
    camera.lookAt(next[0]-sin*lead,elevation+appearance.height/100*.53+.14*reach+s.pitch*.8,next[1]-cos*lead);
    camera.updateMatrixWorld();
  }
  const now=performance.now(),last=reported.current;
  if(onPose){
   const view=camera.getWorldDirection(direction.current),horizontal=Math.hypot(view.x,view.z)||1;
   const pose:WallWalkPose={position:[next[0]*1000,next[1]*1000],direction:[view.x/horizontal,view.z/horizontal],height:camera.position.y*1000,slope:view.y/horizontal};
   if(!last||Math.hypot(last.pose.position[0]-pose.position[0],last.pose.position[1]-pose.position[1])>4||
       Math.hypot(last.pose.direction[0]-pose.direction[0],last.pose.direction[1]-pose.direction[1])>.004||
       Math.abs(last.pose.slope-pose.slope)>.004||Math.abs(last.pose.height-pose.height)>4){
    if(!last||now-last.time>=100){
     onPose(pose);
     reported.current={pose,time:now};
    }else invalidate();
   }
  }
  if(f||r||turn||s.goal)invalidate();
 },-.2);
 return active&&thirdPerson?<WalkAvatar appearance={appearance} root={avatar} lastInput={lastInput} busy={busy}/>:null;
}
export function WalkHud({requestWalk}:{requestWalk?:()=>void}) {
 const pending=useRef<{action:string;released:boolean}|null>(null);
 const command=(action:string,pressed:boolean)=>window.dispatchEvent(new CustomEvent('roomdesign:walk-control',{detail:{action,pressed}}));
 useEffect(()=>{
   let timer:ReturnType<typeof setTimeout>|undefined;
   const ready=()=>{
     const press=pending.current;
     pending.current=null;
     if(!press)return;
     command(press.action,true);
     if(press.released)timer=setTimeout(()=>command(press.action,false),120);
   };
   const cancel=()=>{pending.current=null;};
   window.addEventListener('roomdesign:walk-ready',ready);
   window.addEventListener('blur',cancel);
   return ()=>{window.removeEventListener('roomdesign:walk-ready',ready);window.removeEventListener('blur',cancel);clearTimeout(timer);};
 },[]);
 const release=(action:string)=>{
   if(pending.current?.action===action)pending.current.released=true;
   command(action,false);
 };
 return <div className="rd-walk-hud"><p>Пустое место — осмотреться · Мебель — перетащить · Два пальца / колесо — движение</p><div role="group" aria-label="Перемещение в виде из глаз">{[['turnLeft','↶','Повернуть влево'],['forward','↑','Вперёд'],['turnRight','↷','Повернуть вправо'],['left','←','Шаг влево'],['back','↓','Назад'],['right','→','Шаг вправо']].map(([action,icon,label])=><button key={action} aria-label={label} title={label} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);if(requestWalk){pending.current={action,released:false};requestWalk();}else command(action,true);}} onPointerUp={()=>release(action)} onPointerCancel={()=>release(action)} onLostPointerCapture={()=>release(action)}>{icon}</button>)}</div></div>;}
