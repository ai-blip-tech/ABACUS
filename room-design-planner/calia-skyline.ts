import {BoxGeometry,BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Group,Mesh,Shape,Vector3,type Material} from 'three';
import {taylorMeshParts} from './calia-taylor-sliding-seat-mesh';
import {splitCaliaUpholsteryAtFold} from './calia-upholstery-fold';

type Bounds=ReturnType<ReturnType<typeof taylorMeshParts>>;
type Part={bounds:Bounds;meshes:Mesh[];bolsters:Mesh[]};
type ControlKind='back'|'head'|'arm';
export type SkylineControl={
 id:number;kind:ControlKind;meshes:Mesh[];state:number;travel:number;tilt:number;
 move:(travel:number,tilt:number)=>void;
};

const steel={color:0x303032,metalness:.56,roughness:.38};
const longAxis=new Vector3(0,0,1);
const angleUp=.60;

function center({left,right}:Bounds){return (left+right)/2;}

function within(piece:Bounds,region:Bounds){
 return piece.left>=region.left-.016&&piece.right<=region.right+.016&&
  piece.back>=region.back-.028&&piece.front<=region.front+.032;
}

function copyCloth(source:BufferGeometry,triangles:number[],material:Material){
 const copy=new BufferGeometry();
 const positions:number[]=[],normals:number[]=[];
 const vertices=new Map<number,number>();
 const position=source.getAttribute('position'),normal=source.getAttribute('normal');
 copy.setIndex(triangles.map(original=>{
  const existing=vertices.get(original);
  if(existing!==undefined)return existing;
  const id=positions.length/3;
  vertices.set(original,id);
  positions.push(position.getX(original),position.getY(original),position.getZ(original));
  normals.push(normal.getX(original),normal.getY(original),normal.getZ(original));
  return id;
 }));
 copy.setAttribute('position',new Float32BufferAttribute(positions,3));
 copy.setAttribute('normal',new Float32BufferAttribute(normals,3));
 copy.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
 return upholsteredMesh(copy,material);
}

function upholsteredMesh(geometry:BufferGeometry,material:Material){
 const mesh=new Mesh(geometry,material);
 mesh.userData.baseMaterialSlots=[false];
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

function makeSupport(group:Group,material:Material,width:number,height:number){
 const mesh=new Mesh(new BoxGeometry(width,height,1),material);
 mesh.userData={baseMaterialSlots:[false],accentMaterialSlots:[true],accentMaterial:steel};
 mesh.visible=false;
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.raycast=function(raycaster,intersections){
  if(this.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
 };
 group.add(mesh);
 return (from:Vector3,to:Vector3,visible:boolean)=>{
  mesh.visible=visible;
  if(!visible)return;
  const direction=to.clone().sub(from);
  mesh.position.copy(from).addScaledVector(direction,.5);
  mesh.scale.z=direction.length();
  mesh.quaternion.setFromUnitVectors(longAxis,direction.normalize());
 };
}

function makeArmBracket(material:Material){
 const outline=new Shape();
 outline.moveTo(-.036,-.12);
 outline.lineTo(-.036,-.007);
 outline.quadraticCurveTo(-.036,.016,-.014,.016);
 outline.lineTo(.014,.016);
 outline.quadraticCurveTo(.036,.016,.036,-.007);
 outline.lineTo(.036,-.12);
 outline.lineTo(.021,-.12);
 outline.lineTo(.021,-.018);
 outline.quadraticCurveTo(.021,-.008,.011,-.008);
 outline.lineTo(-.011,-.008);
 outline.quadraticCurveTo(-.021,-.008,-.021,-.018);
 outline.lineTo(-.021,-.12);
 outline.closePath();
 const depth=.024;
 const geometry=new ExtrudeGeometry(outline,{
  depth,curveSegments:4,bevelSize:.002,bevelThickness:.002,bevelSegments:2,
 });
 geometry.translate(0,0,-depth/2);
 const mesh=new Mesh(geometry,material);
 mesh.name='Skyline armrest hinge';
 mesh.userData={baseMaterialSlots:[false],accentMaterialSlots:[true],accentMaterial:steel};
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.raycast=()=>{};
 return mesh;
}

function control(id:number,kind:ControlKind,meshes:Mesh[],move:SkylineControl['move']):SkylineControl{
 for(const mesh of meshes)mesh.userData.caliaHeadrest=id;
 move(0,0);
 return {id,kind,meshes,move,state:0,travel:0,tilt:0};
}

function prepareBack(group:Group,part:Part,id:number,material:Material){
 const carrier=new Group(),head=new Group();
 // Follow the crease under the folded pad so the exposed fabric meets the bolster.
 const [lower,upper]=splitCaliaUpholsteryAtFold(part.meshes,.525,part.bounds.back,-.38);
 for(const mesh of part.meshes)mesh.geometry.dispose();
 const lowerMesh=upholsteredMesh(lower,material),upperMesh=upholsteredMesh(upper,material);
 carrier.add(lowerMesh,...part.bolsters,head);
 head.add(upperMesh);
 group.add(carrier);

 const {bounds}=part;
 const pivot=new Vector3(center(bounds),.668,bounds.back+.342);
 const angle=1.32;
 const positions=upper.getAttribute('position');
 let top=0;
 for(let i=0;i<positions.count;i++){
  const y=pivot.y+(positions.getY(i)-pivot.y)*Math.cos(angle)-(positions.getZ(i)-pivot.z)*Math.sin(angle);
  top=Math.max(top,y);
 }
 const lift=1.04-top;
 const supports=[.22,.78].map(fraction=>{
  const x=bounds.left+(bounds.right-bounds.left)*fraction;
  return {
   root:new Vector3(x,.409,bounds.back+.209),
   tip:new Vector3(x,.483,bounds.back+.168),
   draw:makeSupport(group,material,.023,.022),
  };
 });
 return [
  control(id,'back',[lowerMesh,...part.bolsters],travel=>{
   carrier.position.set(0,Math.sin(Math.PI*travel)*.071,-.42*travel);
   for(const {root,tip,draw} of supports)draw(root,tip.clone().add(carrier.position),travel>.08);
  }),
  control(id+1,'head',[upperMesh],travel=>{
   head.rotation.x=angle*travel;
   head.position.copy(pivot).applyQuaternion(head.quaternion).negate().add(pivot);
   head.position.y+=lift*travel;
  }),
 ];
}

function prepareArm(group:Group,part:Part,id:number,halfWidth:number,material:Material){
 const carrier=new Group();
 const bracket=makeArmBracket(material);
 carrier.add(...part.meshes);
 group.add(carrier,bracket);
 const {bounds}=part;
 const side=Math.sign(center(bounds));
 const innerEdge=side<0?bounds.right:bounds.left;
 const outerEdge=side<0?bounds.left:bounds.right;
 // The slide runs inside the upholstered side. Its hinge stays below the arm pad.
 const pivot=new Vector3(
  innerEdge+(outerEdge-innerEdge)*.28,
  bounds.bottom+.016,
  (bounds.back+bounds.front)/2,
 );
 const extension=halfWidth+.22-Math.abs(outerEdge);
 return control(id,'arm',part.meshes,(travel,tilt)=>{
  carrier.rotation.z=side*angleUp*tilt;
  carrier.position.copy(pivot).applyQuaternion(carrier.quaternion).negate().add(pivot);
  carrier.position.x+=side*extension*travel;
  const rise=.018*Math.sin(Math.PI*travel)+.058*tilt;
  carrier.position.y+=rise;
  // Only the short fork comes out of the side. The horizontal slide stays inside.
  bracket.visible=tilt>.02;
  bracket.position.set(pivot.x+side*(extension*travel-.036),pivot.y+rise,pivot.z);
 });
}

export function prepareSkyline(group:Group){
 const sources=group.children.filter((node):node is Mesh=>node instanceof Mesh).map(mesh=>({
  mesh,identify:taylorMeshParts(mesh.geometry),
 }));
 const halfWidth=group.userData.width/200;
 const backs:Part[]=[],arms:Part[]=[];
 const candidates=new Set<Bounds>();
 for(const {mesh,identify} of sources){
  const count=mesh.geometry.getAttribute('position').count;
  for(let vertex=0;vertex<count;vertex++)candidates.add(identify(vertex));
 }
 for(const bounds of candidates){
  const width=bounds.right-bounds.left,depth=bounds.front-bounds.back;
  if(bounds.bottom>.437&&bounds.bottom<.464&&bounds.top>=.762&&bounds.back<-.49&&bounds.front<.04&&width>.63){
   if(!backs.some(part=>Math.abs(center(part.bounds)-center(bounds))<.09))backs.push({bounds,meshes:[],bolsters:[]});
  }
  if(bounds.bottom>.422&&bounds.bottom<.452&&bounds.top>.589&&bounds.top<.615&&depth>.65&&width>.33&&width<.43&&
   (bounds.left< -halfWidth+.11||bounds.right>halfWidth-.11)){
   if(!arms.some(part=>Math.abs(center(part.bounds)-center(bounds))<.09))arms.push({bounds,meshes:[],bolsters:[]});
  }
 }
 backs.sort((a,b)=>a.bounds.left-b.bounds.left);
 arms.sort((a,b)=>a.bounds.left-b.bounds.left);
 if(arms.length!==2||backs.length!==(halfWidth>1.3?3:2))throw Error('Skyline adjustable parts unavailable');

 const material=[sources[0].mesh.material].flat()[0];
 for(const {mesh,identify} of sources){
  const geometry=mesh.geometry,index=geometry.getIndex()!;
  const ranges=geometry.groups.length?[...geometry.groups]:[{start:0,count:index.count,materialIndex:0}];
  const fixed:number[]=[],moving=new Map<Mesh[],number[]>();
  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of ranges){
   const fixedStart=fixed.length;
   for(let i=start;i<start+count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),piece=identify(a);
    let destination:Mesh[]|undefined;
    if(!mesh.userData.baseMaterialSlots[materialIndex]&&piece.bottom>.421){
     // The outer bolster end caps overlap the arm's bounds in the corner asset.
     // Attach the whole roll to its back before looking for arm upholstery.
     const back=backs.find(back=>within(piece,back.bounds));
     if(back&&piece.top<.615&&piece.back>=back.bounds.back+.052&&piece.front<=back.bounds.back+.30){
      destination=back.bolsters;
     }else{
      const arm=piece.top<.618?arms.find(arm=>within(piece,arm.bounds)):undefined;
      destination=(arm??back)?.meshes;
     }
    }
    if(!destination){fixed.push(a,b,c);continue;}
    const triangles=moving.get(destination)??[];
    triangles.push(a,b,c);
    moving.set(destination,triangles);
   }
   if(fixed.length>fixedStart)geometry.addGroup(fixedStart,fixed.length-fixedStart,materialIndex);
  }
  geometry.setIndex(fixed);
  for(const [destination,indices] of moving)destination.push(copyCloth(geometry,indices,material));
 }
 return [
  ...backs.flatMap((part,index)=>prepareBack(group,part,index*2,material)),
  ...arms.map((part,index)=>prepareArm(group,part,backs.length*2+index,halfWidth,material)),
 ];
}
