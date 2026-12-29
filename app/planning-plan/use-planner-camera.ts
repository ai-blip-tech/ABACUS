'use client';
import {useRef,useState,type RefObject} from 'react';
import type {PlannerViewControl} from './planner-view';
import type {MeasureDoc} from '@/lib/measured-plan/measure-model';
import type {PlannerRenderResult} from './render-result-dialog';
import {cameraManifest,cameraRenderManifest} from '@/lib/visualizations/brief.mjs';
import {attachTileFinishes} from '@/lib/visualizations/tile-finishes.mjs';
import {materialAtlas} from '@/lib/visualizations/client';
import renderProducts from '@/lib/wall-elevations/products.json';
import renderWallpapers from '@/lib/wallpaper-catalog';
export function usePlannerCamera({planner,project,plan,sheet,onError:setError,onNotice:setNotice}:{planner:RefObject<PlannerViewControl|null>;project:{id:string}|null;plan:MeasureDoc|null;sheet:number;onError:(value:string)=>void;onNotice:(value:string)=>void}){
 const [cameraMode,setCameraMode]=useState(false),[rendering,setRendering]=useState(false),[renderResult,setRenderResult]=useState<PlannerRenderResult|null>(null),inFlight=useRef(false);
 const toggleCamera=()=>{if(!cameraMode)planner.current?.clearSelection();setCameraMode(active=>!active);};
 async function takePhoto(projectId:string,onCapture?:(id:string,image:string)=>void){
 if(inFlight.current)return;inFlight.current=true;setRendering(true);setError('');setNotice('Создаём фотореалистичный рендер…');try{const capture=await planner.current?.capture();if(!capture?.image)throw Error('Не удалось снять текущий ракурс');const jobId=crypto.randomUUID();onCapture?.(jobId,capture.image);const snapshot=await planner.current?.snapshot();const products=[...renderProducts,...Object.values(snapshot?.scene?.nodes||{}).flatMap((n:any)=>n.metadata?.roomDesignTileProducts||[])].map((p:any)=>({...p,width:p.width??p.widthMm/1000,height:p.height??p.heightMm/1000,thickness:p.thickness??p.thicknessMm}));const visible=cameraRenderManifest(cameraManifest(capture.scene,plan,products,renderWallpapers),capture);
 const manifest={...await attachTileFinishes(visible,products,async (ids:string[])=>{
   const params=new URLSearchParams({scope:'surfaces',type:'porcelain',ids:ids.join(',')});
   const response=await fetch('/api/catalog?'+params);
   if(!response.ok)throw Error('Не удалось проверить тип поверхности плитки. Повторите снимок.');
   return (await response.json()).products ?? [];
 }),camera:capture.camera,sheet};const references=[capture.surfaceMap?.image,...await materialAtlas(manifest.samples)].filter(Boolean),response=await fetch('/api/projects/'+encodeURIComponent(projectId)+'/visualizations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:jobId,image:capture.image,manifest:{...manifest,samples:manifest.samples.map((s:any)=>({id:s.id,name:s.name,maskHex:s.maskHex}))},references,outputSize:capture.width<capture.height?'1024x1536':'1536x1024'})}),result=await response.json();if(!response.ok)throw Error(result.error||'Не удалось создать рендер');if(result.status==='ready'){let image=result.image;if(!image){const listed=await fetch('/api/projects/'+encodeURIComponent(projectId)+'/visualizations',{cache:'no-store'}).then(response=>response.json());image=listed.items?.find((item:any)=>item.id===result.id)?.image;}if(typeof image==='string'&&image.startsWith('/api/projects/'+projectId+'/assets/visual-render-'))setRenderResult({id:result.id,image});else throw Error('Рендер сохранён, но не удалось открыть изображение. Откройте «Концепции и материалы».');setNotice('Рендер добавлен в раздел «Концепция и материалы».');if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('roomdesign:planner-render:'+projectId);channel.postMessage(result.id);channel.close();}}else setNotice('Рендер создаётся…');}catch(e){setNotice('');setError((e as Error).message);}finally{inFlight.current=false;setRendering(false);}}
 const photograph=async()=>{if(project)await takePhoto(project.id);};
 return{takePhoto,cameraMode,setCameraMode,rendering,renderResult,setRenderResult,toggleCamera,photograph};
}
