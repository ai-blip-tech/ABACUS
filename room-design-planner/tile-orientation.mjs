import {pieceSize} from './tile-products.mjs';
import {tileDragGroup} from './tile-drag.mjs';
import {fillRegion} from './tile-wall-fill.mjs';
import {visiblePieceRects} from './wall-tile-pieces.mjs';
import {patternRecipe} from './wall-pattern-phase.mjs';

export function layoutDirection(piece){
 const [width,height]=pieceSize(piece);
 return width===height?(piece.angle%180===90?'vertical':'horizontal'):(height>width?'vertical':'horizontal');
}

export function angleForLayout(productId,direction){
 return layoutDirection({productId,angle:0})===direction?0:90;
}

const overlap=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
const hasArea=b=>b[2]-b[0]>1e-6&&b[3]-b[1]>1e-6;
const equalBounds=(a,b)=>a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const isVisible=(piece,bounds)=>visiblePieceRects(piece).some(rect=>hasArea(overlap(rect,bounds)));

export function activeLayoutTile(all,side,bounds,selectedId){
 const selected=all.find(p=>p.id===selectedId&&p.side===side&&p.grid);
 return selected||all.find(p=>p.side===side&&p.grid&&isVisible(p,bounds));
}

export function tileLayoutGroups(all,side,bounds,selectedId){
 const selected=all.find(p=>p.id===selectedId&&p.side===side&&p.grid);
 if(selected)return [tileDragGroup(selected,all)];
 const groups=[],seen=new Set();
 for(const piece of all){
  if(piece.side!==side||!piece.grid||seen.has(piece.id))continue;
  const group=tileDragGroup(piece,all);
  for(const entry of group)seen.add(entry.id);
  if(group.some(entry=>isVisible(entry,bounds)))groups.push(group);
 }
 return groups;
}

export function orientTileLayouts(all,groups,direction,length,height,holes,scope,oldRegions={}){
 const changed=new Map(),regions={...oldRegions},groupIds=[];
 let count=0,cut=0,candidates=0;
 for(const group of groups){
  const first=group[0],recipe=patternRecipe(group),grid=first.grid;
  const original=grid.region||first.clipBounds||[0,0,length,height],bounds=overlap(original,scope);
  if(bounds[2]-bounds[0]<.02||bounds[3]-bounds[1]<.02||layoutDirection(recipe)===direction)continue;
  const whole=equalBounds(bounds,original),angle=(recipe.angle+90)%360;
  const style={productId:recipe.productId,joint:first.joint,grout:first.grout,angle};
  const masks=first.masks||[];
  const origin=grid.manualPhase||grid.phaseDrag?grid.origin:undefined;
  const result=fillRegion(length,height,first.side,{...style,...(origin?{origin}:{})},[...holes,...masks],bounds);
  if(!result.pieces.length)continue;
  const groupId=(whole&&grid.groupId)||result.pieces[0]?.grid?.groupId||crypto.randomUUID();
  // A shared structural wall can contain one old grid spanning two rooms.
  const outside=whole?[]:group.flatMap(p=>{
   const remainder={...p,masks:[...(p.masks||[]),bounds]};
   return visiblePieceRects(remainder).length?[remainder]:[];
  });
  const cells=new Map(group.map(p=>[p.grid.column+':'+p.grid.row,p]));
  const replacement=result.pieces.map(p=>{
   const previous=whole?cells.get(p.grid.column+':'+p.grid.row):undefined;
   return {...p,id:previous?.id||p.id,productId:previous?.productId||p.productId,angle:previous?(previous.angle+90)%360:p.angle,
    masks:first.masks,grid:{...p.grid,groupId,freeFill:grid.freeFill,...(origin?{manualPhase:true}:{})}};
  });
  changed.set(first.id,[...outside,...replacement]);
  for(const p of group.slice(1))changed.set(p.id,[]);
  if(oldRegions[grid.groupId]&&whole)regions[groupId]={...oldRegions[grid.groupId],angle};
  if(replacement.length)groupIds.push(groupId);
  count+=result.pieces.length;cut+=result.cut;candidates+=result.candidates;
 }
 return changed.size?{pieces:all.flatMap(p=>changed.get(p.id)??[p]),regions,groupIds,report:{count,cut,candidates}}:null;
}
