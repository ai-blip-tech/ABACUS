'use client';
import {RefreshPlanButton} from '../refresh-plan-button';
import {refreshDecoratedPlan} from '@/lib/wall-decoration/refresh-plan';
import {syncOpenings} from '@/lib/planning-plan/opening-sync';
import {usePlannerCamera} from '../planning-plan/use-planner-camera';
import {PlannerCameraButton,PlannerCameraOverlay} from '../planning-plan/planner-camera-controls';
import RenderResultDialog from '../planning-plan/render-result-dialog';
import {EyeViewIcon} from '../planning-plan/eye-view-icon';
import {WorkspaceFullscreenButton} from '../workspace-fullscreen-button';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import EditorHeader from '../editor-header';
import {PlannerView,type PlannerViewControl} from '../planning-plan/planner-view';
import {Floor2Catalog} from '../planning-floor-2/floor-catalog';
import '../planning-floor-2/floor-2.css';
import {floorTileFromProduct} from '@/lib/floor-tile-product';
import {PlanningSaveQueue} from '@/lib/planning-plan/save-queue';
import {planFingerprint,planningFromPlanner} from '@/lib/planning-plan/planner-sync';
import {plannerDraftKey,readPlannerDraft} from '@/lib/planning-plan/planner-draft';
import {manualSheetIndex} from '@/lib/planning-plan/manual-workspace';
import type {PlanningAlbum} from '@/lib/planning-plan/variants';
import type {MeasureDoc} from '@/lib/measured-plan/measure-model';
import {detectedRooms} from '@/lib/measured-plan/measure-rooms';
import {inside,projectToSegment,selectedWallQueue,wallInView,wallSurfaces,wallWorkContext,type WallWalkPose} from '@/lib/wall-decoration/surfaces';
import {WallPlan} from './wall-plan';
import '../planning-plan/planner-view.css';
import './walls.css';
export default function WallDecorationPage(){
 const [project,setProject]=useState<any>(null),[user,setUser]=useState<any>(null),[album,setAlbum]=useState<PlanningAlbum|null>(null),[plan,setPlan]=useState<MeasureDoc|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[activeId,setActiveId]=useState(''),[opened,setOpened]=useState(true),[general,setGeneral]=useState(false),[corner,setCorner]=useState<'left'|'right'|null>(null),[mini,setMini]=useState(false),[dirty,setDirty]=useState(false),[catalogFormat,setCatalogFormat]=useState(''),[catalog,setCatalog]=useState(false),[loaded,setLoaded]=useState(false);
 const [keepWalkView,setKeepWalkView]=useState(false);
 const [walkPose,setWalkPose]=useState<WallWalkPose|null>(null);
 const [sceneVersion,setSceneVersion]=useState(0),[refreshing,setRefreshing]=useState(false);const refreshGuard=useRef(false);
 const revision=useRef(-1),queue=useRef<PlanningSaveQueue<PlanningAlbum>|null>(null),planner=useRef<PlannerViewControl>(null),catalogContext=useRef<any>(null),dirtyRef=useRef(false);dirtyRef.current=dirty;
 const {cameraMode,rendering,renderResult,setRenderResult,toggleCamera,photograph}=usePlannerCamera({planner,project,plan,sheet:album?manualSheetIndex(album)+1:1,onError:setError,onNotice:setNotice});
 useEffect(()=>{if(!notice||busy||rendering)return;const timer=setTimeout(()=>setNotice(''),15000);return()=>clearTimeout(timer);},[notice,busy,rendering]);
 const rooms=useMemo(()=>plan?detectedRooms(plan):[],[plan]);
 const surfaces=useMemo(()=>plan?wallSurfaces(plan,rooms):[],[plan,rooms]),ordered=useMemo(()=>selectedWallQueue(surfaces,surfaces.map(s=>s.id)),[surfaces]),active=ordered.find(s=>s.id===activeId)||ordered[0],index=active?ordered.findIndex(s=>s.id===active.id):0;
 const lookedAt=useMemo(()=>general&&plan&&walkPose?wallInView(plan,surfaces,walkPose):null,[general,plan,surfaces,walkPose]);
 const shownWall=general?lookedAt?.surface:active;
 const currentRoom=general&&walkPose?rooms.find(room=>inside(walkPose.position,room.polygon)&&!room.holes.some(hole=>inside(walkPose.position,hole))):null;
 const shownIndex=shownWall?ordered.findIndex(surface=>surface.id===shownWall.id):-1;
 const activeRoom=rooms.find(room=>room.id===active?.roomId);
 const context=useMemo(()=>active&&!general?{...wallWorkContext(active,surfaces,corner),displayName:`Стена ${index+1}`,keepWalkView,
  room:activeRoom?{polygon:activeRoom.polygon,holes:activeRoom.holes,anchor:activeRoom.anchor}:undefined,
 }:null,[active,activeRoom,surfaces,general,corner,index,keepWalkView]);
 function switchWalkView(){
  if(general&&walkPose&&plan){
   const front=lookedAt||wallInView(plan,surfaces,{...walkPose,slope:0});
   const candidates=currentRoom?surfaces.filter(surface=>surface.roomId===currentRoom.id):surfaces;
   const closest=candidates.reduce<(typeof surfaces)[number]|undefined>((chosen,surface)=>
    !chosen||projectToSegment(walkPose.position,surface.a,surface.b).distance<projectToSegment(walkPose.position,chosen.a,chosen.b).distance?surface:chosen,undefined);
   const target=front?.surface||closest;
   if(target)setActiveId(target.id);
  }
  setKeepWalkView(general);
  setWalkPose(null);
  setGeneral(!general);
  setCorner(null);
 }
 useEffect(()=>{const c=new AbortController();(async()=>{try{const id=new URLSearchParams(location.search).get('project');if(!id)throw Error('Выберите проект');const auth=await fetch('/api/auth/me',{signal:c.signal}).then(r=>r.json());if(!auth.user)throw Error('Войдите в Room Design');const r=await fetch('/api/projects/'+id+'/planning-plan',{cache:'no-store',signal:c.signal}),data=await r.json();if(!r.ok)throw Error(data.error);const q=new PlanningSaveQueue<PlanningAlbum>(data.revision,async body=>{const res=await fetch('/api/projects/'+id+'/planning-plan',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return{...await res.json(),ok:res.ok,status:res.status};});queue.current=q;revision.current=data.revision;let document=data.document;if(!document){document=(await q.request('start-manual',{baseKind:data.bases.measured?'measured':'manual'})).document;}if(c.signal.aborted)return;setUser(auth.user);setProject(data.project);setAlbum(document);const saved=document.variants.manual?.plan||null;let restored=saved;
if(saved){try{const cached=await readPlannerDraft(plannerDraftKey(id,saved.id));if(c.signal.aborted)return;if(cached?.scene&&cached?.baseline){const base=planningFromPlanner(saved,cached.baseline,cached.baseline);if(planFingerprint({...base,floorRegions:saved.floorRegions})===planFingerprint(saved)){restored={...planningFromPlanner(saved,cached.scene,cached.baseline),floorRegions:saved.floorRegions};if(planFingerprint(restored)!==planFingerprint(saved)){setDirty(true);setNotice('Восстановлены несохранённые правки 3D');}}}}catch{if(!c.signal.aborted)setNotice('Не удалось прочитать локальный черновик 3D.');}}
if(c.signal.aborted)return;
setPlan(restored);}catch(e){if(!c.signal.aborted)setError((e as Error).message);}finally{if(!c.signal.aborted)setLoaded(true);}})();return()=>c.abort();},[]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 async function refreshPlan(manual=false){if(!project||!plan||!album||busy||catalog||refreshGuard.current)return;refreshGuard.current=true;setRefreshing(true);try{const r=await fetch('/api/projects/'+project.id+'/planning-plan',{cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error);const latest=data.document?.variants.manual?.plan,previous=album.variants.manual?.plan;if(!latest||!previous)return;if(!manual&&data.revision===revision.current)return;if(latest.id!==plan.id&&dirtyRef.current)throw Error('Открыт другой лист. Сначала сохраните правки исходного листа.');const current=dirtyRef.current&&planner.current?await snapshot():plan;if(!current)return;const next=refreshDecoratedPlan(current,previous,latest);setPlan(next);setSceneVersion(v=>v+1);setAlbum(data.document);revision.current=data.revision;queue.current=new PlanningSaveQueue<PlanningAlbum>(data.revision,async body=>{const response=await fetch('/api/projects/'+project.id+'/planning-plan',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {...await response.json(),ok:response.ok,status:response.status};});setKeepWalkView(false);setCorner(null);setError('');setNotice('План обновлён. Стены, проёмы и напольное покрытие соответствуют планировочному решению.');
 }catch(e){setError((e as Error).message);}finally{refreshGuard.current=false;setRefreshing(false);}}
 useEffect(()=>{if(!project||!plan||!album)return;const refresh=()=>void refreshPlan();const channels=typeof BroadcastChannel!=='undefined'?['roomdesign:floor-coverings:','roomdesign:planning:'].map(name=>new BroadcastChannel(name+project.id)):[];channels.forEach(c=>c.addEventListener('message',refresh));const message=(e:MessageEvent)=>{if(e.origin===location.origin&&['roomdesign:floor-coverings-updated','roomdesign:stage-active','roomdesign:planning-updated'].includes(e.data?.type))refresh();};window.addEventListener('message',message);window.addEventListener('focus',refresh);return()=>{channels.forEach(c=>c.close());window.removeEventListener('message',message);window.removeEventListener('focus',refresh);};},[project,plan,album,busy,catalog,opened]);
 const onDirty=useCallback(()=>setDirty(true),[]);
 const openCatalog=useCallback((target?:{widthMm:number;heightMm:number})=>{catalogContext.current={id:activeId,corner};setCatalogFormat(target?target.widthMm+'x'+target.heightMm:'');setCatalog(true);},[activeId,corner]);
 const navigate=useCallback((direction:number)=>{if(!ordered.length||busy||catalog)return;setKeepWalkView(false);setActiveId(ordered[(index+direction+ordered.length)%ordered.length].id);setCorner(null);},[ordered,index,busy,catalog]);
 useEffect(()=>{if(!opened||general)return;const key=(e:KeyboardEvent)=>{if(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]')||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();navigate(e.key==='ArrowRight'?1:-1);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[opened,general,navigate]);
 async function snapshot(){if(!opened||!planner.current||!plan)return plan;const s=await planner.current.snapshot();return planningFromPlanner(plan,s.scene,s.baseline);}
 async function printWalls(){const tab=window.open('about:blank','_blank');if(!tab){setError('Разрешите открытие вкладки для печати');return;}setBusy(true);setError('');try{if(!planner.current||!plan||!project)throw Error('Дождитесь загрузки стен');const capture=await planner.current.snapshot(),next=planningFromPlanner(plan,capture.scene,capture.baseline),key=crypto.randomUUID();localStorage.setItem('roomdesign-wall-print:'+key,JSON.stringify({scene:capture.scene,plan:next,surfaces:wallSurfaces(next),name:project.name,sheet:album?manualSheetIndex(album)+1:1,createdAt:new Date().toISOString()}));tab.location.href='/wall-elevations/print?key='+key;tab.opener=null;}catch(e){tab.close();setError((e as Error).message);}finally{setBusy(false);}}
 async function save(){if(!queue.current)return;setBusy(true);setError('');try{const next=await snapshot();if(!next)throw Error('Нет плана для сохранения');const r=await queue.current.request('workspace-save',{plan:next});setAlbum(r.document);revision.current=r.revision;setPlan(next);setDirty(false);setNotice('Проект сохранён');const channel=new BroadcastChannel('roomdesign:wall-decoration:'+project.id);channel.postMessage({saved:true});channel.close();}catch(e){setError((e as Error).message+' Правки остаются в открытом редакторе.');}finally{setBusy(false);}}
 async function sheet(i:number){if(!album||!queue.current||busy)return;setBusy(true);setError('');try{if(dirtyRef.current){const next=await snapshot();if(next)await queue.current.request('workspace-save',{plan:next});}const r=await queue.current.request('workspace-sheet',{index:i});setAlbum(r.document);revision.current=r.revision;setPlan(r.document.variants.manual!.plan);setOpened(true);setKeepWalkView(false);setGeneral(false);setActiveId('');setDirty(false);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const menu=()=>{location.href='/?project='+project.id+'&stage=planning#меню-проекта';};
 if(!loaded)return <main className="wall-decoration"><p role="status">Открываем стены текущего листа…</p></main>;
 if(!plan||!project)return <main className="wall-decoration"><p role="alert">{error||'Сначала создайте планировочное решение'}</p><a href="/">К проектам</a></main>;
 return <main className="wall-decoration">{renderResult&&<RenderResultDialog result={renderResult} onClose={()=>{setRenderResult(null);requestAnimationFrame(()=>planner.current?.focus());}}/>}<EditorHeader user={user} projectName={project.name} sectionName="Декорирование стен" onHome={()=>location.href='/'} onProjectMenu={menu} onLogin={()=>location.href='/#вход'}/><div className="wall-work-toolbar"><div className="wall-sheets" role="tablist" aria-label="Листы">{[0,1,2].map(i=><button role="tab" aria-selected={manualSheetIndex(album!)===i} key={i} disabled={busy} onClick={()=>void sheet(i)}>Лист {i+1}</button>)}</div><div className="wall-toolbar-actions"><button className="wall-print-button" aria-label="Распечатать коммерческое предложение по стенам" title="Развёртки и спецификация" disabled={busy||catalog} onClick={()=>void printWalls()}>▤</button>{dirty&&<span className="wall-unsaved">Есть изменения</span>}<button className="wall-primary" disabled={busy} onClick={()=>void save()}>{busy?'Сохраняем…':'Сохранить проект'}</button></div></div>{error&&<p className="wall-message" role="alert">{error}</p>}{notice&&<p className="wall-message" role="status">{notice}</p>}
 {!ordered.length?<p className="wall-message">Сначала создайте стены в планировочном решении.</p>:<section className={'wall-workspace '+(general?'is-general':'')}>
 {cameraMode&&<PlannerCameraOverlay rendering={rendering} photograph={photograph}/>}
 <div className="wall-work-heading"><div><b>{general?(currentRoom?.name||'Вид из глаз'):active?.roomName}</b>{shownIndex>=0&&<span>Стена {shownIndex+1} из {ordered.length}</span>}{shownWall?.temporaryHeight&&<small>Высота предварительная: {shownWall.heightMm} мм</small>}</div><div className="wall-heading-actions"><RefreshPlanButton busy={busy||refreshing} onClick={()=>void refreshPlan(true)}/><WorkspaceFullscreenButton target=".wall-workspace" className="wall-inline-fullscreen"/><PlannerCameraButton cameraMode={cameraMode} toggleCamera={toggleCamera} disabled={busy||catalog||rendering}/><button aria-expanded={mini} aria-controls="wall-mini-plan" onClick={()=>setMini(v=>!v)}>Мини-план</button><button className="wall-eye-toggle" aria-label={general?'Вернуться к стене':'Вид из глаз'} title={general?'Вернуться к стене':'Вид из глаз'} aria-pressed={general} onClick={switchWalkView}><EyeViewIcon/></button></div></div>
 {mini&&<div className="wall-mini" id="wall-mini-plan"><WallPlan compact plan={plan} surfaces={surfaces} selected={ordered.map(s=>s.id)} current={shownWall?.id} pose={general?walkPose:null} lookPoint={lookedAt?.point} onChange={()=>{}} onJump={id=>{setKeepWalkView(false);setActiveId(id);setCorner(null);setGeneral(false);setMini(false);}}/></div>}
 {!general&&<><button className="wall-nav is-prev" aria-label="Предыдущая выбранная стена" onClick={()=>navigate(-1)}>‹</button><button className="wall-nav is-next" aria-label="Следующая выбранная стена" onClick={()=>navigate(1)}>›</button><div className="wall-corner-tools">{corner?<button onClick={()=>setCorner(null)}>← К стене</button>:<><button onClick={()=>setCorner('left')}>Рассмотреть левый угол</button><button onClick={()=>setCorner('right')}>Рассмотреть правый угол</button></>}</div></>}
 <PlannerView ref={planner} key={plan.id+':'+sceneVersion} plan={plan} projectId={project.id} projectName={project.name} mode={general?'eye':'3d'} disabled={busy||catalog} wallWork={context} onWallNavigate={navigate} onWalkPose={setWalkPose} onWallTileCatalog={openCatalog} onDirty={onDirty}/>
 </section>}
 {catalog&&<Floor2Catalog open tileOnly purpose="wall" requiredFormat={catalogFormat} target={catalogFormat?'Одна плита · '+catalogFormat.replace('x',' × ')+' мм':`Стена ${index+1}`} onClose={()=>setCatalog(false)} onTry={product=>{const captured=catalogContext.current;if(captured&&captured.id!==activeId){setError('Стена сменилась. Выберите материал ещё раз для текущей стены.');setCatalog(false);return;}const tile=product.tile!;planner.current?.wallTile({...product,...tile,image:new URL(tile.image,location.origin).href});setCatalog(false);}}/>}
 </main>;
}
