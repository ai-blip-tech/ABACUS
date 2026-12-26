import {modularSofaModule,modularSofaMaximumModules,type ModularSofaDefinition,type ModularSofaModule} from '../lib/calia-modular-sofas';
import type {CaliaFactoryPart} from '../lib/calia-armchairs';

type Point={x:number;z:number};
export type ModularSofaPosition=Point&{turn:number};
export type ModularSofaArmrestFinish={ceramicId?:string;leatherId?:string};
export type ModularSofaPlacement={
 id:string;code:string;fabricId?:string;position?:ModularSofaPosition;parked?:boolean;armrest?:ModularSofaArmrestFinish;
};
export const initialModularSofaComposition:ModularSofaPlacement[]=[];

// Rounded edges on the factory meshes sit inside their nominal dimensions.
const seatSeam=20;
const ottomanSeam=18;
type ResolvedPlacement=ModularSofaPlacement&{module:ModularSofaModule};
type PlacedModule=ResolvedPlacement&{origin:Point;turn:number};
type Footprint=PlacedModule&{left:number;top:number;width:number;depth:number;outline?:Point[];cornerTableSections?:Point[][]};
const sideSnap={seam:160,along:275};
const sideRelease={seam:210,along:330};
const positionLimit=40000;

function validPosition(value:unknown):value is ModularSofaPosition{
 if(!value||typeof value!=='object'||!('x' in value)||!('z' in value)||!('turn' in value))return false;
 const {x,z,turn}=value;
 return typeof x==='number'&&Math.abs(x)<=positionLimit&&typeof z==='number'&&Math.abs(z)<=positionLimit&&
  typeof turn==='number'&&turn>=0&&turn<4;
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
  const position=!formerFrontPoufs.has(item.id)&&validPosition(item.position)&&
   (module.docking||module.cornerTableNotch||Number.isInteger(item.position.turn))?item.position:undefined;
  const fabricId=typeof item.fabricId==='string'&&item.fabricId.length<=160?item.fabricId:undefined;
  const ceramicId=typeof item.armrest?.ceramicId==='string'&&item.armrest.ceramicId.length<=160?item.armrest.ceramicId:undefined;
  const leatherId=typeof item.armrest?.leatherId==='string'&&item.armrest.leatherId.length<=160?item.armrest.leatherId:undefined;
  const armrest=ceramicId||leatherId?{ceramicId,leatherId}:undefined;
  modules.push({id:item.id,code:module.code,fabricId,position,parked:position&&item.parked===true?true:undefined,...(armrest?{armrest}:{})});
 }
 return [...modules.filter(item=>!formerFrontPoufs.has(item.id)),...modules.filter(item=>formerFrontPoufs.has(item.id))];
}

function rotate(x:number,z:number,turn:number):Point{
 if(!Number.isInteger(turn)){
  const angle=turn*Math.PI/2;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  return {x:x*cos-z*sin,z:x*sin+z*cos};
 }
 switch((turn%4+4)%4){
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

function rectangle(left:number,top:number,right:number,bottom:number):Point[]{
 return [{x:left,z:top},{x:right,z:top},{x:right,z:bottom},{x:left,z:bottom}];
}

function footprint(item:PlacedModule):Footprint{
 const {module,origin}=item;
 if(module.cornerTableNotch){
  const [x,z]=module.cornerTableNotch;
  // The tabletop has a free inner corner. Test its two arms separately.
  const sections=[rectangle(0,0,module.width,z),rectangle(0,z,x,module.depth)]
   .map(section=>section.map(point=>at(item,point.x,point.z)));
  const all=sections.flat();
  const xs=all.map(point=>point.x),zs=all.map(point=>point.z);
  const left=Math.min(...xs),top=Math.min(...zs);
  return {...item,left,top,width:Math.max(...xs)-left,depth:Math.max(...zs)-top,cornerTableSections:sections};
 }
 if(module.docking){
  const outline=module.docking.outline.map(([x,z])=>at(item,x+module.width/2,z+module.depth/2));
  const xs=outline.map(point=>point.x),zs=outline.map(point=>point.z);
  const left=Math.min(...xs),top=Math.min(...zs);
  return {...item,left,top,width:Math.max(...xs)-left,depth:Math.max(...zs)-top,outline};
 }
 const far=at(item,module.width,module.depth);
 return {...item,left:Math.min(origin.x,far.x),top:Math.min(origin.z,far.z),
  width:Math.abs(far.x-origin.x),depth:Math.abs(far.z-origin.z)};
}

function outlinesOverlap(aOutline:Point[],bOutline:Point[],clearance:number){
 const axes=[aOutline,bOutline].flatMap(points=>points.map((a,i)=>{
  const b=points[(i+1)%points.length];
  return {x:a.z-b.z,z:b.x-a.x};
 }));
 return axes.every(axis=>{
  const project=(point:Point)=>point.x*axis.x+point.z*axis.z;
  const a=aOutline.map(project),b=bOutline.map(project);
  return Math.min(Math.max(...a),Math.max(...b))-Math.max(Math.min(...a),Math.min(...b))>clearance*Math.hypot(axis.x,axis.z);
 });
}

function overlaps(box:Footprint,other:Footprint){
 const hasCornerTable=box.cornerTableSections||other.cornerTableSections;
 const clearance=hasCornerTable?3:seatSeam;
 const boundsOverlap=Math.min(box.left+box.width,other.left+other.width)-Math.max(box.left,other.left)>clearance&&
  Math.min(box.top+box.depth,other.top+other.depth)-Math.max(box.top,other.top)>clearance;
 if(!boundsOverlap)return false;
 if(hasCornerTable){
  const sections=(item:Footprint)=>item.cornerTableSections??
   [item.outline??rectangle(item.left,item.top,item.left+item.width,item.top+item.depth)];
  return sections(box).some(a=>sections(other).some(b=>outlinesOverlap(a,b,clearance)));
 }
 return !box.outline||!other.outline||outlinesOverlap(box.outline,other.outline,clearance);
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
 if(left.sideArm && right.sideArm)return false;
 return !left.freestanding&&!right.freestanding&&left.terminal!=='right'&&right.terminal!=='left'&&
  (!left.docking||!!left.docking.right)&&(!right.docking||!!right.docking.left);
}

function cornerTableJoints(placement:ResolvedPlacement,anchor:PlacedModule):PlacedModule[]{
 const movingTable=Boolean(placement.module.cornerTableNotch);
 const table=movingTable?placement.module:anchor.module;
 const seat=movingTable?anchor.module:placement.module;
 const notch=table.cornerTableNotch;
 if(!notch||seat.freestanding||seat.height<=table.height||!seat.docking)return [];
 const leftEnd=seat.terminal==='left'||(seat.kind==='corner'&&seat.docking.left?.turn===3);
 return (leftEnd?['left','right'] as const:['right','left'] as const).flatMap(side=>{
  const joint=seat.docking?.[side];
  if(!joint||!Number.isInteger(joint.turn))return [];
  const orientation=side==='right'?1:0;
  const seatTurn=movingTable?anchor.turn:(anchor.turn-orientation+4)%4;
  const tableTurn=movingTable?(anchor.turn+orientation)%4:anchor.turn;
  const clearance=4;
  const corner=rotate(side==='left'?-clearance:seat.width+clearance,-clearance,seatTurn);
  const inner=rotate(notch[0],notch[1],tableTurn);
  const delta={x:corner.x-inner.x,z:corner.z-inner.z};
  return [atPosition(placement,movingTable
   ?{x:anchor.origin.x+delta.x,z:anchor.origin.z+delta.z,turn:tableTurn}
   :{x:anchor.origin.x-delta.x,z:anchor.origin.z-delta.z,turn:seatTurn})];
 });
}

function frontOffset(module:ModularSofaModule,anchor:ModularSofaModule,legacy=false){
 const alignFront=(!legacy&&(module.alignFront||anchor.alignFront))||module.kind==='pouf'||anchor.kind==='pouf';
 return alignFront&&module.kind!=='corner'&&anchor.kind!=='corner'
  ?anchor.depth-module.depth:0;
}

type SideFit='nominal'|'fitted'|'front'|'front-with-upholstered-seam'|'current';

function alignSide(placement:ResolvedPlacement,anchor:PlacedModule,side:'left'|'right',fit:SideFit='current'):PlacedModule|undefined{
 const legacy=fit==='nominal';
 const sourceDocking=anchor.module.docking,targetDocking=placement.module.docking;
 if(!sourceDocking||!targetDocking)return;
 const source=sourceDocking[side];
 const target=targetDocking[side==='left'?'right':'left'];
 if(!source||!target)return;
 const sourceTurn=legacy?source.turn:source.contactTurn??source.turn;
 const targetTurn=legacy?target.turn:target.contactTurn??target.turn;
 const bearing=anchor.turn+sourceTurn;
 const turn=(bearing-targetTurn+4)%4;
 const joint=at(anchor,source.x+anchor.module.width/2,source.z+anchor.module.depth/2);
 const offset=rotate(target.x+placement.module.width/2,target.z+placement.module.depth/2,turn);
 const direction=side==='right'?1:-1;
 const sourceEdge=Math.max(...sourceDocking.outline.map(([x,z])=>direction*rotate(x-source.x,z-source.z,-sourceTurn).x));
 const targetEdge=Math.max(...targetDocking.outline.map(([x,z])=>-direction*rotate(x-target.x,z-target.z,-targetTurn).x));
 // The rounded upholstered edges need to meet below their visible top seam.
 const upholsterySeam=-14;
 const allowance=legacy?3:fit==='front-with-upholstered-seam'?upholsterySeam
  :Math.max(sourceDocking.seamAllowance??upholsterySeam,targetDocking.seamAllowance??upholsterySeam);
 const frontShift=(fit==='current'||fit==='front'||fit==='front-with-upholstered-seam')&&(anchor.module.alignFront||placement.module.alignFront)&&source.front!==undefined&&target.front!==undefined
  ?source.front-target.front:0;
 const seamShift=fit==='current'&&(anchor.module.alignBack||placement.module.alignBack)&&source.back!==undefined&&target.back!==undefined
  ?source.back-target.back:frontShift;
 const gap=rotate(direction*(sourceEdge+targetEdge+allowance),seamShift,bearing);
 return atPosition(placement,{x:joint.x-offset.x+gap.x,z:joint.z-offset.z+gap.z,turn});
}

function after(placement:ResolvedPlacement,anchor:PlacedModule,legacy=false):PlacedModule{
 const joined=legacy?undefined:alignSide(placement,anchor,'right');
 if(joined)return joined;
 const turn=(anchor.turn+Number(anchor.module.kind==='corner'))%4;
 const {module}=placement;
 const origin=at({origin:outgoing(anchor),turn},-sideSeam(module,anchor.module),frontOffset(module,anchor.module,legacy));
 return atPosition(placement,{...origin,turn});
}

function before(placement:ResolvedPlacement,anchor:PlacedModule,legacy=false):PlacedModule{
 const joined=legacy?undefined:alignSide(placement,anchor,'left');
 if(joined)return joined;
 const {module}=placement;
 const corner=module.kind==='corner';
 const turn=(anchor.turn+4-Number(corner))%4;
 const joint=at(anchor,sideSeam(module,anchor.module),frontOffset(module,anchor.module,legacy));
 const outgoingOffset=rotate(module.width,corner?module.depth:0,turn);
 return atPosition(placement,{x:joint.x-outgoingOffset.x,z:joint.z-outgoingOffset.z,turn});
}

export function refitModularSofaJoints(sofa:ModularSofaDefinition,placements:ModularSofaPlacement[],previousFit:SideFit|'rectangular'='nominal'):ModularSofaPlacement[]{
 const fixed=placements.flatMap(item=>{
  const module=modularSofaModule(sofa,item.code);
  return item.position&&module?.docking&&!module.freestanding&&!item.parked?[atPosition({...item,module},item.position)]:[];
 });
 const positions=new Map<string,ModularSofaPosition>();
 const visited=new Set<string>();
 for(const root of fixed){
  if(visited.has(root.id))continue;
  const queue=[{previous:root,current:root}];
  visited.add(root.id);
  for(const {previous,current} of queue){
   for(const side of ['left','right'] as const){
    const neighbor=fixed.find(candidate=>{
     if(visited.has(candidate.id))return false;
     if(!(side==='left'?canJoin(candidate.module,previous.module):canJoin(previous.module,candidate.module)))return false;
     const legacy=previousFit==='rectangular'
      ?(side==='left'?before:after)(candidate,previous,true)
      :alignSide(candidate,previous,side,previousFit);
     return legacy&&Math.hypot(legacy.origin.x-candidate.origin.x,legacy.origin.z-candidate.origin.z)<2&&
      Math.abs(legacy.turn-candidate.turn)<.001;
    });
    if(!neighbor)continue;
    const fitted=alignSide(neighbor,current,side);
    if(!fitted)continue;
    positions.set(neighbor.id,positionOf(fitted));
    visited.add(neighbor.id);
    queue.push({previous:neighbor,current:fitted});
   }
  }
 }
 return placements.map(item=>positions.has(item.id)?{...item,position:positions.get(item.id)}:item);
}

export type ModularSofaTableMount={elevation:number;left:boolean;right:boolean};

export function modularSofaTableMounts(modules:readonly PlacedModule[]){
 const mounts=new Map<string,ModularSofaTableMount>();
 for(const table of modules){
  if(!table.module.sideTable||table.parked)continue;
  const seatOn=(side:'left'|'right')=>modules.find(seat=>{
   if(seat.module.seatHeight===undefined||!(side==='left'?canJoin(seat.module,table.module):canJoin(table.module,seat.module)))return false;
   const joint=alignSide(seat,table,side);
   return joint&&Math.hypot(joint.origin.x-seat.origin.x,joint.origin.z-seat.origin.z)<3&&
    Math.abs((joint.turn-seat.turn+6)%4-2)<.002;
  });
  const left=seatOn('left'),right=seatOn('right');
  if(!left&&!right)continue;
  const seatHeight=Math.min(left?.module.seatHeight??Infinity,right?.module.seatHeight??Infinity);
  mounts.set(table.id,{left:!!left,right:!!right,elevation:((table.module.tableTopHeight??seatHeight)-table.module.height)/1000});
 }
 return mounts;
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
 if(!composition.length)return {width:0,depth:0,height:0,center:{x:0,z:0},modules:[],parts:[],overlap:false,tableMounts:modularSofaTableMounts([])};
 const placed=new Map<string,Footprint>();
 for(const item of composition){
  if(item.position)placed.set(item.id,footprint(atPosition(item,item.position)));
 }
 const fixed=placed.size>0;
 const hasTerminalModules=sofa.id==='gio-multilove-sofa'||sofa.modules.some(module=>module.terminal||module.sideArm);
 const row:Footprint[]=[];
 for(const placement of composition){
  const existing=placed.get(placement.id);
  if(existing){row.push(existing);continue;}
  const ordered=[...row].reverse();
  const connected=ordered.filter(item=>!item.parked);
  // A second end module may need the free joint at the opposite end of the row.
  const anchors=fixed?[...connected,...ordered.filter(item=>item.parked)]
   :sofa.searchOppositeEnd&&placement.module.terminal?connected:ordered.slice(0,1);
  const joints=anchors.map(anchor=>({
   right:canJoin(anchor.module,placement.module)?after(placement,anchor):undefined,
   left:hasTerminalModules&&canJoin(placement.module,anchor.module)?before(placement,anchor):undefined,
   leftFirst:anchor.module.docking?.preferredSide==='left',
  }));
  const preferLeft=placement.module.docking?.preferLeftPlacement;
  const sides=preferLeft?(['left','right'] as const):(['right','left'] as const);
  const rowOptions=sofa.recentModuleFirst
   ?joints.flatMap(({left,right,leftFirst})=>preferLeft||leftFirst?[left,right]:[right,left])
   :sides.flatMap(side=>joints.map(joint=>joint[side]));
  const cornerOptions=[...placed.values()].reverse().flatMap(anchor=>cornerTableJoints(placement,anchor));
  const options=[...rowOptions,...cornerOptions].flatMap(option=>option?[footprint(option)]:[]);
  let position=options.find(box=>[...placed.values()].every(other=>!overlaps(box,other)));
  if(!position&&(placement.module.freestanding||hasTerminalModules&&row.length)){
   // A new terminal without a free joint stays alongside the composition for repositioning.
   const free=placed.size
    ?{x:Math.max(...[...placed.values()].map(other=>other.left+other.width))+240,z:row[0]?.top??0,turn:0}
    :{x:0,z:0,turn:0};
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
 const center={x:start+width/2,z:back+depth/2};
 const modules=footprints.map(item=>({...item,left:item.left-start,top:item.top-back}));
 const tableMounts=modularSofaTableMounts(modules);
 const height=Math.max(...modules.map(item=>item.module.height+(tableMounts.get(item.id)?.elevation??0)*1000));
 const overlap=modules.some((box,index)=>modules.slice(0,index).some(other=>overlaps(box,other)));
 // Resolve the soft arm's upholstery from the actual joint, including curved seats.
 for(const arm of modules){
  if(arm.module.sideArm!=='soft')continue;
  arm.fabricId=undefined;
  let best=12; // maximum joint clearance in mm
  for(const seat of modules){
   if(seat.module.sideArm||seat.parked||arm.parked)continue;
   for(const side of ['left','right'] as const){
    const a=seat.module.docking?.[side],b=arm.module.docking?.[side==='left'?'right':'left'];
    if(!a||!b)continue;
    const u=at(seat,a.x+seat.module.width/2,a.z+seat.module.depth/2);
    const v=at(arm,b.x+arm.module.width/2,b.z+arm.module.depth/2);
    const distance=Math.hypot(u.x-v.x,u.z-v.z);
    if(distance<best){best=distance;arm.fabricId=seat.fabricId;}
   }
  }
 }
 const parts=modules.map((item):CaliaFactoryPart=>{
  const position=modularSofaModuleCenter(item);
  return {
   ...modularSofaModelPart(sofa,item.module),
   offset:[(position.x-center.x)/1000,(position.z-center.z)/1000],
   rotationY:(item.module.assetYaw??0)-90*item.turn,
   elevation:tableMounts.get(item.id)?.elevation,
  };
 });
 return {width,depth,height,center,modules,parts,overlap,tableMounts};
}

export type ModularSofaLayout=ReturnType<typeof modularSofaLayout>;
type RowAdjustment={id:string;position:ModularSofaPosition};
export type ModularSofaDragPosition={position:ModularSofaPosition;snapped:boolean;row?:RowAdjustment[]};

export function modularSofaPlacements(layout:ModularSofaLayout):ModularSofaPlacement[]{
 return layout.modules.map(({id,code,fabricId,position,parked,armrest})=>({id,code,fabricId,position,parked,...(armrest?{armrest}:{})}));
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
 if(moving.module.docking||anchor.module.docking||moving.turn!==anchor.turn||moving.module.kind==='corner'||anchor.module.kind==='corner')return [];
 const readingTurn=(4-anchor.turn)%4;
 const alongRow=(item:PlacedModule)=>rotate(item.origin.x,item.origin.z,readingTurn);
 const candidates=[moving,...others.filter(item=>!item.module.freestanding&&item.turn===anchor.turn&&item.module.kind!=='corner')];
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
  const joints=cornerTableJoints(moving,anchor).map(module=>({module,anchor,side:module.turn}));
  const bearing=(side:'left'|'right',fallback:number)=>{
   const joint=anchor.module.docking?.[side];
   return joint?anchor.turn+(joint.contactTurn??joint.turn):fallback;
  };
  if(canJoin(moving.module,anchor.module))joints.push({module:before(moving,anchor),anchor,side:bearing('left',anchor.turn)});
  if(canJoin(anchor.module,moving.module)){
   const next=after(moving,anchor);
   joints.push({module:next,anchor,side:bearing('right',next.turn)});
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
