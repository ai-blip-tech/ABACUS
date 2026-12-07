import {BoxGeometry,Group,MathUtils,Mesh,Vector3,type Material} from 'three';
import {makeBackrest} from './calia-adjustable-backrests';
import {taylorMeshParts} from './calia-taylor-sliding-seat-mesh';

export type CaliaSlidingSofa='sommier'|'toby-wing';

type Bounds=ReturnType<ReturnType<typeof taylorMeshParts>>;
type MovingPad={kind:'arm'|'back';bounds:Bounds;authoredOpen:boolean;meshes:Mesh[]};

const mechanismFinish={color:0x303032,metalness:.54,roughness:.4};
const referenceAxis=new Vector3(0,0,1);
const midX=(b:Bounds)=>(b.left+b.right)/2;

function inFootprint(piece:Bounds,region:Bounds){
 return piece.left>=region.left-.008&&piece.right<=region.right+.008&&
  piece.back>=region.back-.008&&piece.front<=region.front+.008;
}

function identifyPads(pieces:Set<Bounds>,model:CaliaSlidingSofa,cornerScene:boolean):MovingPad[]{
 if(cornerScene){
  // The factory's sectional Toby Wing file already has one wing and one back open.
  // Its back shells and matching cushions are split across several meshes.
  return [
   [-1.033,-.321,-.898,-.480],[-.329,.485,-.778,-.356],[.456,1.272,-.776,-.355],
  ].map(([left,right,back,front],index)=>({
   kind:'back',bounds:{left,right,back,front,bottom:.415,top:.9},authoredOpen:index===0,meshes:[],
  } as MovingPad)).concat([...pieces].filter(b=>
   b.bottom>.425&&b.top>.56&&b.top<.574&&b.right-b.left>.34&&b.front-b.back>.73,
  ).map(bounds=>({kind:'arm',bounds,authoredOpen:midX(bounds)<0,meshes:[]})));
 }
 const sommier=model==='sommier';
 const pads:MovingPad[]=[];
 for(const bounds of pieces){
  const {bottom,top,front,back,left,right}=bounds;
  const width=right-left,depth=front-back;
  if(width>.66&&depth>.32&&bottom>(sommier?.376:.236)&&bottom<(sommier?.385:.246)&&top>(sommier?.94:.72)){
   pads.push({kind:'back',bounds,authoredOpen:false,meshes:[]});
  }else if(width>.34&&width<.42&&depth>.73&&bottom>(sommier?.388:.247)&&
   top>(sommier?.565:.38)&&top<(sommier?.577:.40)){
   pads.push({kind:'arm',bounds,authoredOpen:false,meshes:[]});
  }
 }
 return pads;
}

function support(section:Group,material:Material){
 const link=new Mesh(new BoxGeometry(.016,.011,1),material);
 link.name='Sliding cushion support';
 link.userData={baseMaterialSlots:[false],accentMaterialSlots:[true],accentMaterial:mechanismFinish};
 link.castShadow=link.receiveShadow=true;
 link.raycast=()=>{};
 section.add(link);
 const direction=new Vector3();
 return (from:Vector3,to:Vector3,visible:boolean)=>{
  link.visible=visible;
  if(!link.visible)return;
  direction.subVectors(to,from);
  link.position.copy(from).lerp(to,.5);
  link.scale.z=direction.length();
  link.quaternion.setFromUnitVectors(referenceAxis,direction.normalize());
 };
}

function preparePad(section:Group,pad:MovingPad,model:CaliaSlidingSofa){
 const carrier=new Group();
 const {bounds:b,kind,meshes,authoredOpen}=pad;
 carrier.add(...meshes);
 section.add(carrier);
 const arm=kind==='arm',side=Math.sign(midX(b));
 const behindSeat=model==='sommier'&&!arm;
 const travel=arm?new Vector3(side*.25,0,0):new Vector3(0,0,-.42);
 const authored=authoredOpen?1:0;
 const pivot=new Vector3(midX(b),b.bottom+.045,arm?(b.back+b.front)/2:b.back+.19);
 const tip=pivot.clone();
 tip.y=b.bottom+.025;
 const root=tip.clone().addScaledVector(travel,-authored);
 root.y=b.bottom-.09;
 root.addScaledVector(travel,arm?.29:-.22);
 if(behindSeat){
  root.set(pivot.x,b.bottom-.185,b.back-.095);
  tip.set(pivot.x,b.bottom+.051,b.back+.231);
 }
 const material=[meshes[0].material].flat()[0];
 const draw=support(section,material);
 const mount=behindSeat?new Vector3(pivot.x,root.y,b.back-.032):undefined;
 const drawMount=mount?support(section,material):undefined;
 const anchor=new Vector3();
 function move(progress:number){
  const arc=Math.sin(progress*Math.PI);
  carrier.rotation.set(arm?0:-.13*arc,0,arm?side*.16*arc:0);
  carrier.position.copy(pivot).applyQuaternion(carrier.quaternion).negate().add(pivot);
  carrier.position.addScaledVector(travel,progress-authored);
  carrier.position.y+=.079*arc;
  anchor.copy(tip).applyQuaternion(carrier.quaternion).add(carrier.position);
  // The Sommier linkage exits behind the rear panel as the backrest opens.
  const visible=behindSeat?anchor.z<b.back-.115:progress>.08;
  draw(root,anchor,visible);
  if(mount)drawMount?.(mount,root,visible);
 }
 move(0);
 return {meshes,move};
}

function isBakedLinkage(piece:Bounds,materialName:string,model:CaliaSlidingSofa,cornerScene:boolean){
 // Each supplied pose includes fixed links underneath the pads. The moving
 // links replace these pieces so stationary brackets cannot show through a seat.
 if(model==='sommier')return materialName==='05'&&piece.bottom>.26&&piece.top<.468;
 if(cornerScene)return materialName==='mat9';
 return piece.bottom>.085&&piece.top<.273;
}

function prepareSection(section:Group,model:CaliaSlidingSofa,cornerScene:boolean){
 const sources=section.children.filter((node):node is Mesh=>node instanceof Mesh).map(mesh=>({
  mesh,piece:taylorMeshParts(mesh.geometry),
 }));
 const pieces=new Set<Bounds>();
 for(const {mesh,piece} of sources){
  const index=mesh.geometry.getIndex()!;
  for(let face=0;face<index.count;face+=3)pieces.add(piece(index.getX(face)));
 }
 const pads=identifyPads(pieces,model,cornerScene);
 for(const {mesh,piece} of sources){
  const {geometry}=mesh,index=geometry.getIndex()!,slots=[mesh.material].flat();
  const ranges=geometry.groups.length?[...geometry.groups]:[{start:0,count:index.count,materialIndex:0}];
  const fixed:number[]=[],moving=new Map<MovingPad,number[]>();
  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of ranges){
   const first=fixed.length;
   for(let face=start;face<start+count;face+=3){
    const a=index.getX(face),b=index.getX(face+1),c=index.getX(face+2),bounds=piece(a);
    if(isBakedLinkage(bounds,slots[materialIndex].name,model,cornerScene))continue;
    const pad=mesh.userData.baseMaterialSlots[materialIndex]?undefined:pads.find(pad=>{
     if(bounds===pad.bounds)return true;
     if(pad.kind==='arm')return false;
     if(cornerScene)return bounds.bottom>=.414&&inFootprint(bounds,pad.bounds);
     return model==='toby-wing'&&bounds.bottom>.24&&bounds.top>.56&&
      inFootprint(bounds,{...pad.bounds,back:pad.bounds.back-.052});
    });
    if(!pad){fixed.push(a,b,c);continue;}
    const indices=moving.get(pad)??[];
    if(indices.length===0)moving.set(pad,indices);
    indices.push(a,b,c);
   }
   if(fixed.length>first)geometry.addGroup(first,fixed.length-first,materialIndex);
  }
  geometry.setIndex(fixed);
  for(const [pad,indices] of moving){
   const cushion=new Mesh(makeBackrest(geometry,indices),slots[0]);
   cushion.userData.baseMaterialSlots=[false];
   cushion.castShadow=cushion.receiveShadow=true;
   pad.meshes.push(cushion);
  }
 }
 if(!pads.length||pads.some(pad=>!pad.meshes.length))throw Error('Sliding upholstery unavailable');
 return pads.map(pad=>preparePad(section,pad,model));
}

export function prepareCaliaSlidingUpholstery(object:Group,model:CaliaSlidingSofa,parts?:readonly {file:string}[]){
 const sections=parts?object.children as Group[]:[object];
 return sections.flatMap((section,index)=>
  parts?.[index].file.includes('pm2121')?[]:prepareSection(section,model,model==='toby-wing'&&!parts),
 ).map(({meshes,move},id)=>{
  for(const mesh of meshes)mesh.userData.caliaHeadrest=id;
  return {id,meshes,move,progress:0};
 });
}
