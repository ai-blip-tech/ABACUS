'use client';
import {forwardRef,useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {floorRegionGeometry} from '@/lib/measured-plan/measure-floor-finishes';
import {editorKeyCommand} from '@/lib/planning-plan/key-command';
import type {FurnitureItem} from '@/lib/planning-plan/furniture';
import type {MeasureDoc} from '@/lib/measured-plan/measure-model';
import type {WallWalkPose,wallWorkContext} from '@/lib/wall-decoration/surfaces';
import {plannerDraftKey,readPlannerDraft,writePlannerDraft,type PlannerSnapshot} from '@/lib/planning-plan/planner-draft';
import type {CoverProduct} from "@/lib/floor-2/model";
export type PlannerViewControl={history:(direction:"undo"|"redo")=>void;raisePhone:()=>Promise<void>;rememberFurnitureView:()=>Promise<void>;addFurniture:(item:FurnitureItem)=>Promise<{warning?:string}>;clearSelection:()=>void;configureCabinet:(kind:"dresser"|"tv_stand")=>void;wallTile:(product:any)=>void;wallZoom:(action:'in'|'out'|'fit')=>void;floor:(plan:MeasureDoc)=>void;floorEditing:(active:boolean)=>void;focus:()=>void;snapshot:()=>Promise<PlannerSnapshot>;capture:()=>Promise<any>};
import type { VisitorAppearance } from "@/lib/planning-plan/visitor-appearance";
export const plannerEntry = '/room-design-planner/view';
export const PlannerView=forwardRef<PlannerViewControl,{plan:MeasureDoc;porcelain?:boolean;tileSamples?:CoverProduct[];onTileSample?:(p:CoverProduct)=>void;galleryOpen?:boolean;appearance?:VisitorAppearance;photoSidebarHeight?:number;phone?:'raising'|'camera'|null;thirdPerson?:boolean;onEnterWalk?:()=>void;onHistoryChange?:(state:{canUndo:boolean;canRedo:boolean})=>void;onSceneChange?:(scene:PlannerSnapshot["scene"])=>void;projectId:string;projectName:string;disabled?:boolean;mode:'3d'|'eye';floorEditing?:boolean;wallWork?:ReturnType<typeof wallWorkContext>|null;onWallNavigate?:(direction:number)=>void;onWalkPose?:(pose:WallWalkPose)=>void;onWallTileCatalog?:(target?:{tileId:string;widthMm:number;heightMm:number})=>void;onFloorSelect?:(id:string)=>void;onFloorSync?:(regions:NonNullable<MeasureDoc["floorRegions"]>)=>void;onDirty:()=>void}>(({plan,porcelain,tileSamples,onTileSample,galleryOpen,appearance,photoSidebarHeight,phone,thirdPerson,onEnterWalk,onHistoryChange,onSceneChange,projectId,projectName,onDirty,disabled,mode,onFloorSelect,floorEditing,onFloorSync,onWallTileCatalog,wallWork,onWallNavigate,onWalkPose},control)=>{
 const frame=useRef<HTMLIFrameElement>(null),[session,setSession]=useState(()=>crypto.randomUUID()),[ready,setReady]=useState(false),[editingTextures,setEditingTextures]=useState(false),[error,setError]=useState(''),pending=useRef(new Map<string,{resolve:(s:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>());
 const origin = plannerEntry?.startsWith('http:') ? new URL(plannerEntry).origin : typeof window !== 'undefined' ? window.location.origin : '';
 const [frameSession,setFrameSession]=useState('');
 const [phase,setPhase]=useState<'module'|'scene'|'viewer'>('module');
 const [startupError,setStartupError]=useState('');
 const [retrying,setRetrying]=useState(false);
 const automaticRetryUsed=useRef(false);
 const failedSession=useRef('');
 const wallWorkspace=wallWork!==undefined;
 const [draftError,setDraftError]=useState('');
 const latestDraftWrite=useRef<Promise<void>|null>(null);
 const cacheKey=plannerDraftKey(projectId,plan.id);

 const saveDraft=useCallback((draft:PlannerSnapshot)=>{
  const write=writePlannerDraft(cacheKey,draft);
  latestDraftWrite.current=write;
  void write.then(
   ()=>{if(latestDraftWrite.current===write)setDraftError('');},
   ()=>{if(latestDraftWrite.current===write)setDraftError('Не удалось записать черновик 3D в браузер. Сохраните проект перед закрытием вкладки.');},
  );
 },[cacheKey]);

 const restart=useCallback(()=>{
  setReady(false);
  setEditingTextures(false);
  setError('');
  setStartupError('');
  setPhase('module');
  setSession(crypto.randomUUID());
 },[]);

 const failStartup=useCallback((message:string,retryModule=false)=>{
  if(failedSession.current===session)return;
  failedSession.current=session;
  if(retryModule&&!automaticRetryUsed.current){
   automaticRetryUsed.current=true;
   setRetrying(true);
   restart();
  }else setStartupError(message);
 },[session,restart]);

 function retry(){
  automaticRetryUsed.current=false;
  setRetrying(false);
  restart();
 }

 // Rebinding a callback is not an editor close: keep in-flight save snapshots alive.
 useEffect(()=>()=>{for(const job of pending.current.values()){clearTimeout(job.timer);job.reject(Error('3D-редактор закрыт'));}pending.current.clear();},[session,origin]);
 useEffect(()=>{const receive=(event:MessageEvent)=>{if(event.origin!==origin||event.source!==frame.current?.contentWindow||event.data?.session!==session)return;const data=event.data;
  if(data.type==='pascal:ready'){
   setPhase('scene');
   const target=frame.current;
   const open=(previousScene?:PlannerSnapshot['scene'])=>{
    if(target!==frame.current)return;
    target?.contentWindow?.postMessage({type:'roomdesign:open',session,document:plan,projectId,projectName,previousScene,mode,wallWork,wallWorkspace},origin);
   };
   if(plan.furniture?.length)void readPlannerDraft(cacheKey).then(draft=>open(draft?.scene),()=>open());
   else open();
  }
  if(data.type==='pascal:model-prepare'){void (async()=>{try{const r=await fetch('/api/catalog/model-asset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:data.productId,textureId:data.textureId,inspect:data.surfaceEditing===true,surfaceEditing:data.surfaceEditing===true})}),result=await r.json();if(!r.ok)throw Error(result.error||'Не удалось подготовить модель');frame.current?.contentWindow?.postMessage({type:'roomdesign:model-prepared',session,requestId:data.requestId,result:{...result,...(result.url?{url:location.origin+result.url}:{})}},origin);}catch(e){frame.current?.contentWindow?.postMessage({type:'roomdesign:model-prepared',session,requestId:data.requestId,error:(e as Error).message},origin);}})();}
  if(data.type==='pascal:history')onHistoryChange?.({canUndo:data.canUndo===true,canRedo:data.canRedo===true});
  if(data.type==='pascal:furniture-textures-open')setEditingTextures(data.active===true);
  if(data.type==='roomdesign:wall-work-navigate')onWallNavigate?.(data.direction);
  if(data.type==='pascal:enter-walk')onEnterWalk?.();
  if(data.type==='pascal:wall-walk-pose'&&mode==='eye'&&onWalkPose){
   const pose=data.pose as WallWalkPose|undefined;
   if(pose&&Array.isArray(pose.position)&&pose.position.length===2&&Array.isArray(pose.direction)&&pose.direction.length===2&&
      [...pose.position,...pose.direction,pose.height,pose.slope].every(Number.isFinite))onWalkPose(pose);
  }
  if(data.type==='pascal:wall-tile-catalog')onWallTileCatalog?.(data.target);
  if(data.type==='pascal:floor-select')onFloorSelect?.(data.id);
  if(data.type==='pascal:floor-error')setError(data.error);
  if(data.type==='pascal:scene-prepared')setPhase('viewer');
  if(data.type==='pascal:module-error')failStartup('Не удалось загрузить 3D-редактор.',true);
  if(data.type==='pascal:loaded'){setReady(true);setStartupError('');setRetrying(false);}
  if(data.type==='pascal:phone-ready'||data.type==='pascal:furniture-view'||data.type==='pascal:furniture-added'){
   const job=pending.current.get(data.requestId);
   if(!job)return;
   clearTimeout(job.timer);
   pending.current.delete(data.requestId);
   if(data.error)job.reject(Error(data.error));
   else job.resolve(data);
  }
  if(porcelain && data.type==='pascal:tile-sample' && data.product?.category==='tile' && data.product.tile) onTileSample?.(data.product);
  if(data.type==='pascal:changed'){
   onDirty();
   onSceneChange?.(data.scene);
   const regions=data.scene?.nodes?.slab_roomdesign?.metadata?.roomDesignFloorRegions;
   if(Array.isArray(regions))onFloorSync?.(regions);
   saveDraft({scene:data.scene,baseline:data.baseline});
  }
  if(data.type==='pascal:camera'){const p=pending.current.get(data.requestId);if(!p)return;clearTimeout(p.timer);pending.current.delete(data.requestId);if(data.error)p.reject(Error(data.error));else p.resolve(data);}
  if(data.type==='pascal:snapshot'){
   const p=pending.current.get(data.requestId);if(!p)return;
   clearTimeout(p.timer);pending.current.delete(data.requestId);
   if(data.error)p.reject(Error(data.error));
   else{
    const draft={scene:data.scene,baseline:data.baseline};
    saveDraft(draft);
    p.resolve(draft);
   }
  }
  if(data.type==='pascal:error'){
   const message=data.error||'Не удалось открыть 3D.';
   if(ready)setError(message);
   else failStartup(message);
  }
 };window.addEventListener('message',receive);return()=>{window.removeEventListener('message',receive);};},[session,plan,projectId,projectName,cacheKey,porcelain,onTileSample,onDirty,onHistoryChange,onSceneChange,onEnterWalk,mode,onFloorSelect,onFloorSync,onWallTileCatalog,onWallNavigate,onWalkPose,wallWork,wallWorkspace,origin,ready,failStartup,saveDraft]);
 // Mount after registering the listener so a cached module cannot send ready too early.
 useEffect(()=>{setFrameSession(session);},[session]);
 useEffect(()=>{
  if(ready||startupError)return;
  // The compressed editor bundle alone needs over 20 seconds at 1 Mbit/s.
  const timeLimit=phase==='module'?60000:phase==='scene'&&!wallWorkspace?120000:30000;
  const message=phase==='module'?'Не удалось загрузить 3D-редактор.':phase==='scene'?'Подготовка сцены заняла слишком много времени.':'3D-редактор не показал сцену вовремя.';
  const timer=window.setTimeout(()=>failStartup(message,phase==='module'),timeLimit);
  return()=>window.clearTimeout(timer);
 },[phase,ready,session,startupError,wallWorkspace,failStartup]);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'roomdesign:floor-editing',session,active:floorEditing===true},origin);},[ready,floorEditing,session,origin]);
 useEffect(()=>{if(ready&&porcelain&&tileSamples)frame.current?.contentWindow?.postMessage({type:'roomdesign:tile-samples',session,samples:tileSamples},origin);},[ready,porcelain,tileSamples,session,origin]);
 useEffect(()=>{if(ready&&porcelain&&appearance)frame.current?.contentWindow?.postMessage({type:'roomdesign:visitor-appearance',session,appearance},origin);},[ready,appearance,porcelain,session,origin]);
 useEffect(()=>{if(ready&&porcelain)frame.current?.contentWindow?.postMessage({type:'roomdesign:photo-sidebar-size',session,height:photoSidebarHeight},origin);},[ready,photoSidebarHeight,porcelain,session,origin]);
 useEffect(()=>{if(ready&&porcelain)frame.current?.contentWindow?.postMessage({type:'roomdesign:phone-mode',session,phone,galleryOpen},origin);},[ready,phone,galleryOpen,porcelain,session,origin]);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'roomdesign:view',session,mode,thirdPerson,wallWork:wallWork||null},origin);},[ready,mode,thirdPerson,wallWork,session,origin]);
 useEffect(()=>{if(!ready||disabled)return;const key=(event:KeyboardEvent)=>{if(phone && event.key==='Escape')return;if(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"],dialog,[role="dialog"]'))return;const command=editorKeyCommand(event);if(!command)return;event.preventDefault();event.stopImmediatePropagation();frame.current?.contentWindow?.postMessage({type:'roomdesign:editor-command',session,command},origin);};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[ready,disabled,session,origin,phone]);
 // The host mode switch can keep keyboard focus outside the embedded canvas.
 useEffect(()=>{if(mode!=='eye'||!ready)return;const held=new Set<string>(),arrows=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  const send=(key:string,pressed:boolean)=>frame.current?.contentWindow?.postMessage({type:'roomdesign:walk-key',session,key,pressed},origin);
  const down=(event:KeyboardEvent)=>{const key=event.code||event.key;if(!arrows.has(key)||event.ctrlKey||event.metaKey||event.altKey||(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]')))return;event.preventDefault();event.stopImmediatePropagation();held.add(key);send(key,true);};
  const up=(event:KeyboardEvent)=>{const key=event.code||event.key;if(arrows.has(key)){held.delete(key);send(key,false);}};
  const clear=()=>{for(const key of held)send(key,false);held.clear();};window.addEventListener('keydown',down,true);window.addEventListener('keyup',up,true);window.addEventListener('blur',clear);return()=>{clear();window.removeEventListener('keydown',down,true);window.removeEventListener('keyup',up,true);window.removeEventListener('blur',clear);};
 },[mode,ready,session,origin]);
 function requestFurniture<T>(type:string,payload:Record<string,unknown>,timeout:number):Promise<T>{
  return new Promise((resolve,reject)=>{
   if(!ready){reject(Error('Дождитесь открытия 3D'));return;}
   const requestId=crypto.randomUUID();
   const timer=setTimeout(()=>{pending.current.delete(requestId);reject(Error('3D-редактор не ответил'));},timeout);
   pending.current.set(requestId,{resolve,reject,timer});
   frame.current?.contentWindow?.postMessage({type,session,requestId,...payload},origin);
  });
 }
 useImperativeHandle(control,()=>({
  raisePhone:()=>requestFurniture<void>('roomdesign:raise-phone',{},6000),
  rememberFurnitureView:()=>requestFurniture<void>('roomdesign:remember-furniture-view',{},5000),
  addFurniture:item=>requestFurniture<{warning?:string}>('roomdesign:add-furniture',{item},150000),
  history:direction=>{if(ready)frame.current?.contentWindow?.postMessage({type:"roomdesign:editor-command",session,command:direction},origin);},
  clearSelection:()=>frame.current?.contentWindow?.postMessage({type:'roomdesign:editor-command',session,command:'clear'},origin),configureCabinet:kind=>{if(!ready)return;frame.current?.contentWindow?.postMessage({type:"roomdesign:configure-cabinet-create",session,kind},origin);},wallZoom:action=>frame.current?.contentWindow?.postMessage({type:'roomdesign:wall-zoom',session,action},origin),wallTile:product=>frame.current?.contentWindow?.postMessage({type:'roomdesign:wall-tile-product',session,product},origin),floor:(doc)=>{frame.current?.contentWindow?.postMessage({type:'roomdesign:floor-update',session,regions:doc.floorRegions||[],geometry:(doc.floorRegions||[]).map(r=>({id:r.id,...floorRegionGeometry(doc,r)}))},origin);},floorEditing:active=>frame.current?.contentWindow?.postMessage({type:'roomdesign:floor-editing',session,active},origin),capture:()=>new Promise((resolve,reject)=>{if(!ready){reject(Error('Подождите загрузки камеры'));return;}const requestId=crypto.randomUUID(),timer=setTimeout(()=>{pending.current.delete(requestId);reject(Error('Не удалось получить снимок'));},15000);pending.current.set(requestId,{resolve,reject,timer});frame.current?.contentWindow?.postMessage({type:'roomdesign:capture',session,requestId},origin);}),focus:()=>{frame.current?.focus();frame.current?.contentWindow?.postMessage({type:'roomdesign:focus',session},origin);},snapshot:()=>new Promise((resolve,reject)=>{if(!ready){reject(Error('Подождите загрузки 3D'));return;}const requestId=crypto.randomUUID(),timer=setTimeout(()=>{pending.current.delete(requestId);reject(Error('Room Design Planner не ответил. Правки остаются в открытом 3D-редакторе.'));},15000);pending.current.set(requestId,{resolve,reject,timer});frame.current?.contentWindow?.postMessage({type:'roomdesign:snapshot',session,requestId},origin);})}),[ready,session,origin]);
 const parentOrigin=typeof window==='undefined'?'':window.location.origin;
 const loadingText=phase==='module'
  ?(retrying?'Повторно загружаем 3D-редактор…':'Загружаем 3D-редактор…')
  :phase==='scene'?'Подготавливаем текущий лист…':'Открываем текущий лист в 3D…';
 return <section className="planning-room-planner-stage" data-texture-editor={editingTextures?'open':undefined} aria-label="Планировочное решение в Room Design Planner 3D">
  {!ready&&<div className="planning-room-planner-loading">
   {startupError?<div className="planning-3d-retry"><p role="alert">{startupError}</p><button type="button" onClick={retry}>Повторить загрузку 3D</button></div>:<span role="status">{loadingText}</span>}
  </div>}
  {(error||draftError)&&<p className="planning-bridge-error planning-room-planner-alert" role="alert">{error||draftError}</p>}
  {frameSession===session&&<iframe key={session} inert={disabled||!ready} ref={frame} title="Room Design Planner · 3D планировочного решения" src={`${plannerEntry}?porcelain=${porcelain?1:0}&session=${encodeURIComponent(session)}&parentOrigin=${encodeURIComponent(parentOrigin)}`} allow="fullscreen"/>}
 </section>;
});
PlannerView.displayName='PlannerView';
