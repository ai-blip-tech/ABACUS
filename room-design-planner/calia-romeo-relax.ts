import {BoxGeometry,BufferGeometry,CylinderGeometry,ExtrudeGeometry,Float32BufferAttribute,Group,MathUtils,Mesh,Shape,Vector3,type Material} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {closeSeatMiddle,taylorMeshParts} from './calia-taylor-sliding-seat-mesh';

type Bounds=ReturnType<ReturnType<typeof taylorMeshParts>>;
type Surface={positions:number[];normals:number[];triangles:number[];vertices:Map<number,number>};
// Cut at the inner face of the polished side frame, underneath the arm pad.
const armJoint=-1.431;
const metalLink={color:0xdadddf,metalness:.86,roughness:.20};
const blackSteel={color:0x232426,metalness:.42,roughness:.51};
const linkAxis=new Vector3(0,0,1);
const bracketAxis=new Vector3(0,1,0);

function surface():Surface{return {positions:[],normals:[],triangles:[],vertices:new Map()};}
function midpoint({left,right}:Bounds){return (left+right)/2;}

function headrestForPiece(part:Bounds,cushions:Bounds[]){
 if(part.bottom<.543||part.top<.549||part.top>.674||part.front>=-.447)return -1;
 let match=-1,bestGap=.022;
 for(let id=0;id<cushions.length;id++){
  const cushion=cushions[id];
  const gap=Math.max(0,cushion.left-part.left)+Math.max(0,part.right-cushion.right);
  if(gap<bestGap){match=id;bestGap=gap;}
 }
 return match;
}

function pushFace(surface:Surface,face:number[],positions:number[],normals:number[]){
 const indices=face.map(vertex=>{
  const existing=surface.vertices.get(vertex);
  if(existing!==undefined)return existing;
  const id=surface.positions.length/3;
  const offset=vertex*3;
  surface.vertices.set(vertex,id);
  surface.positions.push(positions[offset],positions[offset+1],positions[offset+2]);
  surface.normals.push(normals[offset],normals[offset+1],normals[offset+2]);
  return id;
 });
 for(let i=1;i<indices.length-1;i++)surface.triangles.push(indices[0],indices[i],indices[i+1]);
}

function clothMesh(surface:Surface,material:Material,moving=false){
 const {positions,normals,triangles}=surface;
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
 geometry.normalizeNormals();
 geometry.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
 geometry.setIndex(triangles);
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh=new Mesh(geometry,material);
 mesh.userData={baseMaterialSlots:[false],caliaMovingPart:moving};
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

function metalMesh(geometry:BufferGeometry,material:Material,accent:typeof metalLink){
 const mesh=new Mesh(geometry,material);
 mesh.userData={baseMaterialSlots:[false],accentMaterialSlots:[true],accentMaterial:accent};
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

function makeLink(group:Group,material:Material,accent:typeof metalLink,width:number,thickness:number){
 const mesh=metalMesh(new BoxGeometry(width,thickness,1),material,accent);
 mesh.visible=false;
 mesh.raycast=function(raycaster,intersections){
  if(this.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
 };
 group.add(mesh);
 return mesh;
}

function makeHeadrestBracket(group:Group,anchor:Vector3,material:Material){
 // Two thin stamped cheeks and a cross pin seated in a recessed shoe.
 // The lateral outline bends back at the hinge before rising to the pad.
 const profile=new Shape();
 profile.moveTo(-.007,.027);
 profile.quadraticCurveTo(.012,.002,.022,.085);
 profile.lineTo(.030,.22);
 profile.quadraticCurveTo(.032,.30,.025,.405);
 profile.lineTo(.009,.71);
 profile.lineTo(.009,.94);
 profile.quadraticCurveTo(.007,1.006,-.003,1.006);
 profile.lineTo(-.013,.972);
 profile.lineTo(-.012,.705);
 profile.lineTo(.004,.375);
 profile.quadraticCurveTo(.008,.315,.006,.235);
 profile.lineTo(-.003,.122);
 profile.quadraticCurveTo(-.016,.091,-.007,.027);
 const cheekShape=new ExtrudeGeometry(profile,{depth:.004,bevelEnabled:true,bevelSize:.0014,bevelThickness:.0014,bevelSegments:2,curveSegments:6});
 cheekShape.rotateY(Math.PI/2);
 const carrier=new Group();
 for(const offset of [-.011,.007]){
  const cheek=metalMesh(cheekShape.clone(),material,metalLink);
  cheek.position.x=offset;
  carrier.add(cheek);
 }
 cheekShape.dispose();
 const pin=new CylinderGeometry(.008,.008,.031,18);
 pin.rotateZ(Math.PI/2);
 const pivotPin=metalMesh(pin,material,metalLink);
 pivotPin.position.set(0,.125,-.010);
 carrier.add(pivotPin);
 const shoe=metalMesh(new RoundedBoxGeometry(.046,.010,.061,2,.004),material,blackSteel);
 shoe.position.copy(anchor).add(new Vector3(0,.001,.006));
 group.add(shoe,carrier);
 carrier.visible=shoe.visible=false;
 carrier.traverse(node=>{
  if(node instanceof Mesh)node.raycast=function(raycaster,intersections){
   if(carrier.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
  };
 });
 shoe.raycast=function(raycaster,intersections){
  if(this.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
 };
 return (end:Vector3,visible:boolean)=>{
  carrier.visible=shoe.visible=visible;
  if(!visible)return;
  const axis=end.clone().sub(anchor);
  carrier.position.copy(anchor);
  carrier.scale.y=axis.length();
  carrier.quaternion.setFromUnitVectors(bracketAxis,axis.normalize());
 };
}

function positionLink(mesh:Mesh,start:Vector3,end:Vector3,visible:boolean){
 mesh.visible=visible;
 if(!visible)return;
 const direction=end.clone().sub(start);
 mesh.position.copy(start).addScaledVector(direction,.5);
 mesh.scale.z=direction.length();
 mesh.quaternion.setFromUnitVectors(linkAxis,direction.normalize());
}

function swing(group:Group,pivot:Vector3,angle:number,up=0,forward=0){
 group.rotation.x=angle;
 group.position.copy(pivot).applyQuaternion(group.quaternion).negate().add(pivot);
 group.position.y+=up;
 group.position.z+=forward;
}

function createRomeoHeadrest(group:Group,pad:Surface,bounds:Bounds,material:Material){
 const carrier=new Group();
 const flap=new Group();
 const cushion=clothMesh(pad,material);
 flap.add(cushion);
 carrier.add(flap);
 group.add(carrier);
 const pivot=new Vector3(midpoint(bounds),.551,bounds.front-.013);
 const brackets=[.26,.74].map(ratio=>{
  const x=MathUtils.lerp(bounds.left,bounds.right,ratio);
  const anchor=new Vector3(x,.546,bounds.back+.091);
  return {
   move:makeHeadrestBracket(carrier,anchor,material),
   mount:new Vector3(x,.557,bounds.front-.165),
  };
 });
 return {carrier,meshes:[cushion],move(progress:number){
  swing(flap,pivot,1.405*progress,.043*progress,-.103*progress);
  for(const {move,mount} of brackets){
   const end=mount.clone().applyQuaternion(flap.quaternion).add(flap.position);
   move(end,progress>.18);
  }
 }};
}

function createRomeoRecliner(group:Group,seat:Surface,back:Surface,foot:Surface,headrest:Group,material:Material){
 closeSeatMiddle(seat.positions,seat.normals,seat.triangles,1,0,armJoint);
 closeSeatMiddle(foot.positions,foot.normals,foot.triangles,1,0,armJoint);
 const seatCarrier=new Group(),backCarrier=new Group(),footCarrier=new Group();
 const seatMesh=clothMesh(seat,material,true),backMesh=clothMesh(back,material),outer=clothMesh(foot,material,true);
 seatCarrier.add(seatMesh);
 backCarrier.add(backMesh,headrest);
 footCarrier.add(outer);
 const footBounds=outer.geometry.boundingBox!;
 const center=(footBounds.min.x+footBounds.max.x)/2;
 const innerLength=.282,innerWidth=footBounds.max.x-footBounds.min.x-.008;
 const inner=new Mesh(new RoundedBoxGeometry(innerWidth,.091,innerLength,3,.023),material);
 inner.geometry.translate(0,0,innerLength/2);
 inner.userData={baseMaterialSlots:[false],caliaMovingPart:true};
 inner.castShadow=inner.receiveShadow=true;
 inner.raycast=function(raycaster,intersections){
  if(this.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
 };
 group.add(seatCarrier,backCarrier,footCarrier,inner);
 const seatPivot=new Vector3(center,.315,-.398);
 const backPivot=new Vector3(center,.384,-.462);
 const footPivot=new Vector3(center,.252,.223);
 const linkages=[center-innerWidth*.38,center+innerWidth*.38].map(x=>({
  x,lower:makeLink(group,material,blackSteel,.023,.025),upper:makeLink(group,material,blackSteel,.022,.020),
 }));
 return {move(progress:number){
  const extend=MathUtils.smoothstep(progress,0,.87),recline=MathUtils.smoothstep(progress,.12,1);
  swing(seatCarrier,seatPivot,.023*recline,.018*recline,.086*recline);
  swing(backCarrier,backPivot,-.155*recline,-.012*recline,.024*recline);

  const angle=MathUtils.lerp(1.42,.294,extend);
  inner.rotation.x=angle;
  inner.position.set(center,MathUtils.lerp(.305,.342,extend),MathUtils.lerp(.151,.348,extend));
  inner.visible=progress>.12;
  const innerTipY=inner.position.y-innerLength*Math.sin(angle);
  const innerTipZ=inner.position.z+innerLength*Math.cos(angle);
  swing(footCarrier,footPivot,-1.18*extend,
   extend*(innerTipY-footPivot.y+.006),extend*(innerTipZ-footPivot.z+.009));

  for(const {x,lower,upper} of linkages){
   const frame=new Vector3(x,.142,.043);
   const elbow=new Vector3(x,.126+.057*extend,.141+.228*extend);
   const tip=new Vector3(x,innerTipY-.034,innerTipZ-.025);
   positionLink(lower,frame,elbow,progress>.13);
   positionLink(upper,elbow,tip,progress>.13);
  }
 }};
}

export function prepareRomeoRelax(group:Group,hasRecliner:boolean){
 const sources=group.children.filter((node):node is Mesh=>node instanceof Mesh).map(mesh=>({
  mesh,identify:taylorMeshParts(mesh.geometry),
 }));
 const cushions:Bounds[]=[];
 for(const {mesh,identify} of sources){
  const vertices=mesh.geometry.getAttribute('position').count;
  for(const part of new Set(Array.from({length:vertices},(_,vertex)=>identify(vertex)))){
   if(part.bottom<.543||part.bottom>.549||part.top<.665||part.front>-.445||part.right-part.left<.75)continue;
   if(!cushions.some(current=>Math.abs(midpoint(current)-midpoint(part))<.04))cushions.push(part);
  }
 }
 cushions.sort((a,b)=>a.left-b.left);
 if(cushions.length!==3)throw Error('Romeo Relax headrest geometry unavailable');
 const pads=cushions.map(()=>surface());
 const seat=surface(),back=surface(),foot=surface();
 const first=Array.isArray(sources[0].mesh.material)?sources[0].mesh.material[0]:sources[0].mesh.material;

 for(const {mesh,identify} of sources){
  const geometry=mesh.geometry,index=geometry.getIndex()!;
  const position=geometry.getAttribute('position');
  const positions=Array.from(position.array),normals=Array.from(geometry.getAttribute('normal').array);
  const ranges=geometry.groups.length?[...geometry.groups]:[{start:0,count:index.count,materialIndex:0}];
  const fixed:number[]=[];
  const cutVertices=new Map<string,number>();
  for(const panel of [...pads,seat,back,foot])panel.vertices.clear();

  function intersect(a:number,b:number){
   const key=a<b?`${a}:${b}`:`${b}:${a}`;
   const found=cutVertices.get(key);
   if(found!==undefined)return found;
   const t=(armJoint-positions[a*3])/(positions[b*3]-positions[a*3]);
   const id=positions.length/3;
   cutVertices.set(key,id);
   positions.push(armJoint,MathUtils.lerp(positions[a*3+1],positions[b*3+1],t),MathUtils.lerp(positions[a*3+2],positions[b*3+2],t));
   for(let axis=0;axis<3;axis++)normals.push(MathUtils.lerp(normals[a*3+axis],normals[b*3+axis],t));
   return id;
  }

  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of ranges){
   const from=fixed.length;
   for(let i=start;i<start+count;i+=3){
    const triangle=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const part=identify(triangle[0]);
    if(mesh.userData.baseMaterialSlots[materialIndex]||mesh.userData.accentMaterialSlots?.[materialIndex]){
     fixed.push(...triangle);
     continue;
    }
    const pad=headrestForPiece(part,cushions);
    if(pad>=0){pushFace(pads[pad],triangle,positions,normals);continue;}
    const insideRecliner=hasRecliner&&part.left<-.69&&part.right<-.402;
    const hasSeat=insideRecliner&&part.bottom>=.251&&part.bottom<.39&&part.top<.535&&part.back>-.635&&part.front>.17;
    const hasFoot=insideRecliner&&part.bottom>.16&&part.bottom<.184&&part.top>.24&&part.top<.265&&part.back>.16&&part.front>.21;
    // The stitching is separate geometry, including the short strips down
    // the two sides of the upholstered back. Move it with its own cushion.
    const hasBack=hasRecliner&&part.left>=cushions[0].left-.006&&part.right<=cushions[0].right+.006&&
     part.bottom>.166&&part.top>.31&&part.top<.55&&part.back<-.36&&part.front<-.34;
    if(hasBack){pushFace(back,triangle,positions,normals);continue;}
    if(!hasSeat&&!hasFoot){fixed.push(...triangle);continue;}
    const movingFace:number[]=[],fixedFace:number[]=[];
    for(let edge=0;edge<3;edge++){
     const a=triangle[edge],b=triangle[(edge+1)%3];
     const from=positions[a*3]-armJoint,to=positions[b*3]-armJoint;
     if(from>=0)movingFace.push(a);
     if(from<=0)fixedFace.push(a);
     if(from*to<0){
      const shared=intersect(a,b);
      movingFace.push(shared);
      fixedFace.push(shared);
     }
    }
    pushFace(hasSeat?seat:foot,movingFace,positions,normals);
    for(let j=1;j<fixedFace.length-1;j++)fixed.push(fixedFace[0],fixedFace[j],fixedFace[j+1]);
   }
   if(fixed.length>from)geometry.addGroup(from,fixed.length-from,materialIndex);
  }
  geometry.setIndex(fixed);
  if(positions.length>position.count*3){
   geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
   geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
   geometry.normalizeNormals();
   geometry.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
  }
 }

 const backrests=pads.map((pad,id)=>{
  const backrest=createRomeoHeadrest(group,pad,cushions[id],first);
  for(const mesh of backrest.meshes)mesh.userData.caliaHeadrest=id;
  return {...backrest,id,progress:0};
 });
 if(hasRecliner&&(!seat.triangles.length||!back.triangles.length||!foot.triangles.length)){
  throw Error('Romeo Relax recliner geometry unavailable');
 }
 const recliner=hasRecliner?createRomeoRecliner(group,seat,back,foot,backrests[0].carrier,first):undefined;
 recliner?.move(0);
 return {backrests,recliner};
}
