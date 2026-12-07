import {modularSofaModule,modularSofaMaximumModules,type ModularSofaDefinition,type ModularSofaModule} from '../lib/calia-modular-sofas';
import type {CaliaFactoryPart} from '../lib/calia-armchairs';

type Point={x:number;z:number};
export type ModularSofaPosition=Point&{turn:number};
export type ModularSofaPlacement={id:string;code:string;fabricId?:string;position?:ModularSofaPosition;parked?:boolean};
export const initialModularSofaComposition:ModularSofaPlacement[]=[];

// Rounded edges on the factory meshes sit inside their nominal dimensions.
const seatSeam=20;
const ottomanSeam=18;
type ResolvedPlacement=ModularSofaPlacement&{module:ModularSofaModule};
type PlacedModule=ResolvedPlacement&{origin:Point;turn:number};
type Footprint=ReturnType<typeof footprint>;
const sideSnap={seam:160,along:275};
const sideRelease={seam:210,along:330};
const positionLimit=40000;

function validPosition(value:unknown):value is ModularSofaPosition{
 if(!value||typeof value!=='object'||!('x' in value)||!('z' in value)||!('turn' in value))return false;
 const {x,z,turn}=value;
 return typeof x==='number'&&Math.abs(x)<=positionLimit&&typeof z==='number'&&Math.abs(z)<=positionLimit&&
  typeof turn==='number'&&Number.isInteger(turn)&&turn>=0&&turn<4;
}

export function readModularSofaComposition(sofa:ModularSofaDefinition,value:unknown):ModularSofaPlacement[]{
 if(!Array.isArray(value)||value.length>modularSofaMaximumModules)return initialModularSofaComposition;
 const modules:ModularSofaPlacement[]=[];
 const formerFrontPoufs=new Set<string>();
 for(const item of value){
  const module=item&&typeof item.code==='string'?modularSofaModule(sofa,item.code):undefined;
  if(!module||module.assetYaw===null||typeof item.id!=='string'||!item.id||modules.some(other=>other.id===item.id)){
   return initialModularSofaComposition;
  }
  if(sofa.id==='banjo'&&module.code==='635'&&typeof item.attachedTo==='string'&&item.parked!==true)formerFrontPoufs.add(item.id);
  const position=!formerFrontPoufs.has(item.id)&&validPosition(item.position)?item.position:undefined;
  const fabricId=typeof item.fabricId==='string'&&item.fabricId.length<=160?item.fabricId:undefined;
  modules.push({id:item.id,code:module.code,fabricId,position,parked:position&&item.parked===true?true:undefined});
 }
 return [...modules.filter(item=>!formerFrontPoufs.has(item.id)),...modules.filter(item=>formerFrontPoufs.has(item.id))];
}

function rotate(x:number,z:number,turn:number):Point{
 switch(turn%4){
  case 1:return {x:-z,z:x};
  case 2:return {x:-x,z:-z};
  case 3:return {x:z,z:-x};
  default:return {x,z};
 }
}

function at({origin,turn}:Pick<PlacedModule,'origin'|'turn'>,x:number,z:number):Point{
 const point=rotate(x,z,turn);
 return {x:origin.x+point.x,z:origin.z+point.z};
}

function footprint(item:PlacedModule){
 const {module,origin}=item;
 const far=at(item,module.width,module.depth);
 return {...item,left:Math.min(origin.x,far.x),top:Math.min(origin.z,far.z),
  width:Math.abs(far.x-origin.x),depth:Math.abs(far.z-origin.z)};
}

function overlaps(box:Footprint,other:Footprint){
 return Math.min(box.left+box.width,other.left+other.width)-Math.max(box.left,other.left)>seatSeam&&
  Math.min(box.top+box.depth,other.top+other.depth)-Math.max(box.top,other.top)>seatSeam;
}

function atPosition(placement:ResolvedPlacement,position:ModularSofaPosition):PlacedModule{
 return {...placement,origin:{x:position.x,z:position.z},turn:position.turn};
}

function outgoing(item:PlacedModule){
 return at(item,item.module.width,item.module.kind==='corner'?item.module.depth:0);
}

function sideSeam(a:ModularSofaModule,b:ModularSofaModule){
 return a.kind==='pouf'||b.kind==='pouf'?ottomanSeam:seatSeam;
}

function canJoin(left:ModularSofaModule,right:ModularSofaModule){
 return left.terminal!=='right'&&right.terminal!=='left';
}

function frontOffset(module:ModularSofaModule,anchor:ModularSofaModule){
 return (module.kind==='pouf'||anchor.kind==='pouf')&&module.kind!=='corner'&&anchor.kind!=='corner'
  ?anchor.depth-module.depth:0;
}

function after(placement:ResolvedPlacement,anchor:PlacedModule):PlacedModule{
 const turn=(anchor.turn+Number(anchor.module.kind==='corner'))%4;
 const {module}=placement;
 const origin=at({origin:outgoing(anchor),turn},-sideSeam(module,anchor.module),frontOffset(module,anchor.module));
 return atPosition(placement,{...origin,turn});
}

function before(placement:ResolvedPlacement,anchor:PlacedModule):PlacedModule{
 const {module}=placement;
 const corner=module.kind==='corner';
 const turn=(anchor.turn+4-Number(corner))%4;
 const joint=at(anchor,sideSeam(module,anchor.module),frontOffset(module,anchor.module));
 const outgoingOffset=rotate(module.width,corner?module.depth:0,turn);
 return atPosition(placement,{x:joint.x-outgoingOffset.x,z:joint.z-outgoingOffset.z,turn});
}

export function modularSofaModelPart(sofa:ModularSofaDefinition,module:ModularSofaModule):CaliaFactoryPart{
 return {
  file:`sofas/${sofa.id}-${(module.mirrorOf??module.code).toLowerCase()}.3ds`,
  dimensions:module.assetYaw?[module.depth,module.width,module.height]:[module.width,module.depth,module.height],
  offset:[0,0],rotationY:module.assetYaw??0,mirrored:!!module.mirrorOf,
  baseMaterials:module.basePartHeight?[]:sofa.baseMaterials,basePartHeight:module.basePartHeight,basePartBottomLimit:.01,
 };
}

export function modularSofaLayout(sofa:ModularSofaDefinition,placements:ModularSofaPlacement[]){
 const composition=placements.flatMap(placement=>{
  const module=modularSofaModule(sofa,placement.code);
  return module&&module.assetYaw!==null?[{...placement,module}]:[];
 });
 if(!composition.length)return {width:0,depth:0,height:0,center:{x:0,z:0},modules:[],parts:[],overlap:false};
 const placed=new Map<string,Footprint>();
 for(const item of composition){
  if(item.position)placed.set(item.id,footprint(atPosition(item,item.position)));
 }
 const fixed=placed.size>0;
 const hasTerminalModules=sofa.modules.some(module=>module.terminal);
 const row:Footprint[]=[];
 for(const placement of composition){
  const existing=placed.get(placement.id);
  if(existing){row.push(existing);continue;}
  const ordered=[...row].reverse();
  const anchors=fixed?[...ordered.filter(item=>!item.parked),...ordered.filter(item=>item.parked)]:ordered.slice(0,1);
  const options=anchors.filter(anchor=>canJoin(anchor.module,placement.module)).map(anchor=>footprint(after(placement,anchor)));
  if(hasTerminalModules){
   options.push(...anchors.filter(anchor=>canJoin(placement.module,anchor.module)).map(anchor=>footprint(before(placement,anchor))));
  }
  let position=options.find(box=>[...placed.values()].every(other=>!overlaps(box,other)));
  if(!position&&hasTerminalModules&&row.length){
   // A new terminal without a free joint stays alongside the composition for repositioning.
   const free={x:Math.max(...[...placed.values()].map(other=>other.left+other.width))+240,z:row[0].top,turn:0};
   position=footprint(atPosition({...placement,position:free,parked:true},free));
  }
  position??=options[0]??footprint(atPosition(placement,{x:0,z:0,turn:0}));
  placed.set(placement.id,position);
  row.push(position);
 }

 const footprints=composition.map(item=>placed.get(item.id)!);
 const start=Math.min(...footprints.map(box=>box.left));
 const back=Math.min(...footprints.map(box=>box.top));
 const width=Math.max(...footprints.map(box=>box.left+box.width))-start;
 const depth=Math.max(...footprints.map(box=>box.top+box.depth))-back;
 const height=Math.max(...footprints.map(box=>box.module.height));
 const center={x:start+width/2,z:back+depth/2};
 const modules=footprints.map(item=>({...item,left:item.left-start,top:item.top-back}));
 const overlap=modules.some((box,index)=>modules.slice(0,index).some(other=>overlaps(box,other)));
 const parts=modules.map(({module,left,top,width:boxWidth,depth:boxDepth,turn}):CaliaFactoryPart=>({
  ...modularSofaModelPart(sofa,module),
  offset:[(left+boxWidth/2-width/2)/1000,(top+boxDepth/2-depth/2)/1000],
  rotationY:(module.assetYaw??0)-90*turn,
 }));
 return {width,depth,height,center,modules,parts,overlap};
}

export type ModularSofaLayout=ReturnType<typeof modularSofaLayout>;
type RowAdjustment={id:string;position:ModularSofaPosition};
export type ModularSofaDragPosition={position:ModularSofaPosition;snapped:boolean;row?:RowAdjustment[]};

export function modularSofaPlacements(layout:ModularSofaLayout):ModularSofaPlacement[]{
 return layout.modules.map(({id,code,fabricId,position,parked})=>({id,code,fabricId,position,parked}));
}

function positionOf(item:PlacedModule):ModularSofaPosition{
 return {...item.origin,turn:item.turn};
}

export function modularSofaModuleCenter(item:Pick<PlacedModule,'module'|'origin'|'turn'>){
 return at(item,item.module.width/2,item.module.depth/2);
}

export function sameModularSofaPosition(a:ModularSofaPosition,b:ModularSofaPosition){
 return a.x===b.x&&a.z===b.z&&a.turn===b.turn;
}

function slidePastObstacles(moving:PlacedModule,position:ModularSofaPosition,previous:ModularSofaPosition,others:Footprint[]){
 const box=footprint(atPosition(moving,position));
 const blocked=others.filter(other=>overlaps(box,other));
 if(!blocked.length)return position;
 const from=footprint(atPosition(moving,previous));
 const shifts:Point[]=[];
 for(const other of blocked){
  const left=other.left, right=left+other.width, back=other.top, front=back+other.depth;
  // Keep the moving piece on its approach side so it can slide along the obstruction.
  if(from.left+from.width<=left+seatSeam)shifts.push({x:left+seatSeam-box.left-box.width,z:0});
  if(from.left>=right-seatSeam)shifts.push({x:right-seatSeam-box.left,z:0});
  if(from.top+from.depth<=back+seatSeam)shifts.push({x:0,z:back+seatSeam-box.top-box.depth});
  if(from.top>=front-seatSeam)shifts.push({x:0,z:front-seatSeam-box.top});
 }
 shifts.sort((a,b)=>Math.abs(a.x)+Math.abs(a.z)-Math.abs(b.x)-Math.abs(b.z));
 for(const shift of shifts){
  const candidate={x:position.x+shift.x,z:position.z+shift.z,turn:position.turn};
  const projected=footprint(atPosition(moving,candidate));
  if(validPosition(candidate)&&others.every(other=>!overlaps(projected,other)))return candidate;
 }
 return null;
}

function fitsTogether(moving:PlacedModule,others:Footprint[],row:RowAdjustment[]=[]){
 const changes=[footprint(moving)];
 const stationary:Footprint[]=[];
 const positions=new Map(row.map(item=>[item.id,item.position]));
 for(const item of others){
  const position=positions.get(item.id);
  if(position)changes.push(footprint(atPosition(item,position)));
  else stationary.push(item);
 }
 return changes.every((box,index)=>validPosition(positionOf(box))&&
  stationary.every(other=>!overlaps(box,other))&&changes.slice(0,index).every(other=>!overlaps(box,other)));
}

function straightenRow(moving:PlacedModule,anchor:Footprint,others:Footprint[]):RowAdjustment[]{
 if(moving.turn!==anchor.turn||moving.module.kind==='corner'||anchor.module.kind==='corner')return [];
 const readingTurn=(4-anchor.turn)%4;
 const alongRow=(item:PlacedModule)=>rotate(item.origin.x,item.origin.z,readingTurn);
 const candidates=[moving,...others.filter(item=>item.turn===anchor.turn&&item.module.kind!=='corner')];
 const seen=new Set([anchor.id]);
 const adjusted:RowAdjustment[]=[];
 for(const direction of [-1,1]){
  let original:PlacedModule=anchor;
  let aligned:PlacedModule=anchor;
  for(;;){
   const origin=alongRow(original);
   let best=45;
   let neighbor:PlacedModule|undefined;
   for(const candidate of candidates){
    if(seen.has(candidate.id))continue;
    if(!(direction===1?canJoin(original.module,candidate.module):canJoin(candidate.module,original.module)))continue;
    const point=alongRow(candidate);
    if(Math.abs(point.z-origin.z-frontOffset(candidate.module,original.module))>160||(point.x-origin.x)*direction<=0)continue;
    const seam=sideSeam(candidate.module,original.module);
    const expected=direction===1?origin.x+original.module.width-seam:origin.x+seam;
    const joint=direction===1?point.x:point.x+candidate.module.width;
    const gap=Math.abs(joint-expected);
    if(gap>=best)continue;
    neighbor=candidate;
    best=gap;
   }
   if(!neighbor)break;
   const next:PlacedModule=neighbor.id===moving.id?moving:(direction===1?after(neighbor,aligned):before(neighbor,aligned));
   seen.add(neighbor.id);
   if(!sameModularSofaPosition(positionOf(neighbor),positionOf(next))){
    adjusted.push({id:neighbor.id,position:positionOf(next)});
   }
   original=neighbor;
   aligned=next;
  }
 }
 return adjusted;
}

export function modularSofaDragPosition(layout:ModularSofaLayout,id:string,point:Point,previous?:ModularSofaDragPosition,
 skip?:ModularSofaPosition):ModularSofaDragPosition|null{
 const moving=layout.modules.find(item=>item.id===id);
 if(!moving)return null;
 // Drag positions use the model's coordinates. The plan's left/top are relative to its visible bounds.
 const others=layout.modules.filter(item=>item.id!==id).map(footprint);
 const candidates=others.flatMap(anchor=>{
  const joints=[];
  if(canJoin(moving.module,anchor.module))joints.push({module:before(moving,anchor),anchor,side:anchor.turn});
  if(canJoin(anchor.module,moving.module)){
   const next=after(moving,anchor);
   joints.push({module:next,anchor,side:next.turn});
  }
  return joints;
 });
 function snapAt(probe:Point):ModularSofaDragPosition|undefined{
  let best:ModularSofaDragPosition|undefined;
  let bestScore=Infinity;
  for(const {module:candidate,anchor,side} of candidates){
   const position=positionOf(candidate);
   if(skip&&sameModularSofaPosition(skip,position))continue;
   const center=modularSofaModuleCenter(candidate);
   const dx=center.x-probe.x,dz=center.z-probe.z;
   const held=previous?.snapped&&sameModularSofaPosition(previous.position,position);
   const tolerance=held?sideRelease:sideSnap;
   const offset=rotate(dx,dz,(4-side)%4);
   const score=Math.max(Math.abs(offset.x)/tolerance.seam,Math.abs(offset.z)/tolerance.along);
   if(score>1||!held&&score>=bestScore)continue;
   const row=straightenRow(candidate,anchor,others);
   const aligned=row.length>0&&fitsTogether(candidate,others,row);
   if(!aligned&&!fitsTogether(candidate,others))continue;
   const target={position,snapped:true,...(aligned?{row}:{})};
   if(held)return target;
   best=target;
   bestScore=score;
  }
  return best;
 }
 const snapped=snapAt(point);
 if(snapped)return snapped;
 const offset=rotate(moving.module.width/2,moving.module.depth/2,moving.turn);
 const position={x:Math.round(point.x-offset.x),z:Math.round(point.z-offset.z),turn:moving.turn};
 if(!validPosition(position))return null;
 const free=slidePastObstacles(moving,position,previous?.position??positionOf(moving),others);
 if(!free)return null;
 // A pointer can be past the seam while the visible module stops against its neighbor.
 if(!sameModularSofaPosition(free,position)){
  const againstNeighbor=snapAt(modularSofaModuleCenter(atPosition(moving,free)));
  if(againstNeighbor)return againstNeighbor;
 }
 return {position:free,snapped:false};
}

export function moveModularSofaModule(layout:ModularSofaLayout,id:string,target:ModularSofaDragPosition):ModularSofaPlacement[]{
 const row=new Map(target.row?.map(item=>[item.id,item.position]));
 return layout.modules.map(item=>({
  id:item.id,code:item.code,fabricId:item.fabricId,
  position:item.id===id?target.position:row.get(item.id)??positionOf(item),
  parked:item.id===id?!target.snapped:row.has(item.id)?false:item.parked,
 }));
}
