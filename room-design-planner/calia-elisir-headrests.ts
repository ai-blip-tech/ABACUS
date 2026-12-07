import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,type Group,type Material} from 'three';
import {taylorMeshParts as connectedParts} from './calia-taylor-sliding-seat-mesh';

type SeatSide='left'|'center'|'right';
type Bounds=ReturnType<ReturnType<typeof connectedParts>>;
type SeatRegion='back'|'seat';
type Upholstery=Mesh<BufferGeometry,Material>;
type Width={left:number;right:number};

type SeatModule={
 bounds:Bounds;
 side:SeatSide;
 meshes:Upholstery[];
 backs:Upholstery[];
 backShell?:Bounds;
 seatShell?:Bounds;
 seatWidth:Width;
};

function referenceBacks(meshes:Mesh[],corner:boolean){
 const sourceNames=corner?['FTE20_0','FTE30_0']:['FTE20_0'];
 const found=new Set<Bounds>();
 for(const mesh of meshes){
  if(!sourceNames.includes(mesh.name))continue;
  const geometry=mesh.geometry as BufferGeometry;
  const identify=connectedParts(geometry);
  for(const vertex of geometry.getIndex()!.array){
   const part=identify(vertex);
   const {left,right,bottom,top,front}=part;
   if(right-left>.52&&bottom>.25&&bottom<.36&&top>.68&&front<(corner?-.32:-.04)){
    found.add(part);
   }
  }
 }
 return [...found].sort((a,b)=>a.left-b.left);
}

function regionForPart(part:Bounds,backLimit:number):SeatRegion|undefined{
 if(part.top>.32&&part.bottom>.22&&part.front<backLimit)return 'back';
 if(part.bottom>.21&&part.top>.32&&part.top<.51&&part.front>backLimit)return 'seat';
}

function partGeometry(source:BufferGeometry,indices:number[]){
 const result=new BufferGeometry();
 const vertexMap=new Map<number,number>();
 const positions:number[]=[],normals:number[]=[];
 const p=source.getAttribute('position'),n=source.getAttribute('normal');
 const triangles=indices.map(index=>{
  const previous=vertexMap.get(index);
  if(previous!==undefined)return previous;
  const vertex=positions.length/3;
  vertexMap.set(index,vertex);
  positions.push(p.getX(index),p.getY(index),p.getZ(index));
  normals.push(n.getX(index),n.getY(index),n.getZ(index));
  return vertex;
 });
 result.setAttribute('position',new Float32BufferAttribute(positions,3));
 result.setAttribute('normal',new Float32BufferAttribute(normals,3));
 result.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
 result.setIndex(triangles);
 result.computeBoundingSphere();
 result.boundingSphere!.radius+=.35;
 return result;
}

function fitWidth(geometries:Upholstery[],source:Width,target:Width,reflect=false){
 const ratio=(target.right-target.left)/(source.right-source.left);
 const scale=reflect?-ratio:ratio;
 const shift=(reflect?target.right:target.left)-scale*source.left;
 for(const {geometry} of geometries){
  geometry.scale(scale,1,1);
  geometry.translate(shift,0,0);
  if(!reflect)continue;
  const index=geometry.getIndex()!;
  for(let face=0;face<index.count;face+=3){
   const second=index.getX(face+1);
   index.setX(face+1,index.getX(face+2));
   index.setX(face+2,second);
  }
 }
}

function closeSectionJoin(mesh:Mesh<BufferGeometry>,seam:number,direction:1|-1,extension:number){
 const geometry=mesh.geometry;
 const index=geometry.getIndex()!;
 const positions=geometry.getAttribute('position'),normals=geometry.getAttribute('normal');
 const groups=geometry.groups.length?geometry.groups:[{start:0,count:index.count,materialIndex:0}];
 const adjusted=new Set<number>();
 const blendWidth=.22;
 for(const {start,count,materialIndex=0} of groups){
  if(mesh.userData.baseMaterialSlots[materialIndex])continue;
  for(let offset=start;offset<start+count;offset++){
   const vertex=index.getX(offset);
   if(adjusted.has(vertex))continue;
   adjusted.add(vertex);
   const x=positions.getX(vertex);
   const distance=(seam-x)*direction;
   if(distance>=blendWidth)continue;
   const t=MathUtils.clamp(distance/blendWidth,0,1);
   positions.setX(vertex,x+direction*extension*(1-t*t*(3-2*t)));
   const stretch=1+extension*6*t*(1-t)/blendWidth;
   const nx=normals.getX(vertex)/stretch,ny=normals.getY(vertex),nz=normals.getZ(vertex);
   const length=Math.hypot(nx,ny,nz)||1;
   normals.setXYZ(vertex,nx/length,ny/length,nz/length);
  }
 }
 positions.needsUpdate=true;
 normals.needsUpdate=true;
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
}

function restPoseForSeat(source:SeatModule,target:SeatModule,reflect:boolean){
 const parts=source.backs.map(back=>{
  const pose=new Mesh(back.geometry.clone(),back.material);
  pose.name=`Elisir ${target.side} alternate back`;
  pose.userData={...back.userData,caliaSeatSide:target.side};
  pose.castShadow=true;
  pose.receiveShadow=true;
  return pose;
 });
 fitWidth(parts,source.seatWidth,target.seatWidth,reflect);
 return parts;
}

const headrestHinge=.49;
const profileSamples=40;

function backProfile(meshes:Upholstery[],center:number){
 const height=Math.max(...meshes.map(({geometry})=>{
  geometry.computeBoundingBox();
  return geometry.boundingBox!.max.y;
 }));
 const segments:number[][]=[];
 for(const {geometry} of meshes){
  const positions=geometry.getAttribute('position');
  const index=geometry.getIndex()!;
  for(let face=0;face<index.count;face+=3){
   const contour:number[]=[];
   for(let edge=0;edge<3;edge++){
    const a=index.getX(face+edge),b=index.getX(face+(edge+1)%3);
    const ax=positions.getX(a),bx=positions.getX(b);
    if((ax<center)===(bx<center))continue;
    const ratio=(center-ax)/(bx-ax);
    contour.push(MathUtils.lerp(positions.getY(a),positions.getY(b),ratio),
     MathUtils.lerp(positions.getZ(a),positions.getZ(b),ratio));
   }
   if(contour.length===4)segments.push(contour);
  }
 }
 const sections:[number,number][]=[];
 for(let sample=0;sample<=profileSamples;sample++){
  const y=MathUtils.lerp(headrestHinge,height-.012,sample/profileSamples);
  let rear=Infinity,front=-Infinity;
  for(const [ay,az,by,bz] of segments){
   if((ay<y)===(by<y))continue;
   const z=MathUtils.lerp(az,bz,(y-ay)/(by-ay));
   rear=Math.min(rear,z);front=Math.max(front,z);
  }
  sections.push(front>rear?[rear,front]:sections.at(-1)??[-.50,-.36]);
 }
 // Use the broad upholstery contour for the transition. The factory folds
 // themselves stay in the rest meshes and are preserved at their endpoints.
 const smoothed=sections.map((_,sample)=>{
  let rear=0,front=0,total=0;
  for(let offset=-3;offset<=3;offset++){
   const weight=4-Math.abs(offset);
   const [from,to]=sections[MathUtils.clamp(sample+offset,0,profileSamples)];
   rear+=from*weight;front+=to*weight;total+=weight;
  }
  return [rear/total,front/total] as const;
 });
 return {height,sections:smoothed};
}

function animateRestPose(meshes:Upholstery[],source:ReturnType<typeof backProfile>,target:ReturnType<typeof backProfile>){
 function displacement(y:number,z:number){
  const level=MathUtils.clamp((y-headrestHinge)/(source.height-headrestHinge),0,1);
  const index=level*profileSamples,next=Math.min(Math.floor(index)+1,profileSamples);
  const a=source.sections[Math.floor(index)],b=source.sections[next];
  const c=target.sections[Math.floor(index)],d=target.sections[next];
  const t=index-Math.floor(index);
  const rear=MathUtils.lerp(a[0],b[0],t),front=MathUtils.lerp(a[1],b[1],t);
  const depth=MathUtils.clamp((z-rear)/Math.max(front-rear,.01),0,1);
  const dz=MathUtils.lerp(MathUtils.lerp(c[0],d[0],t)-rear,MathUtils.lerp(c[1],d[1],t)-front,depth);
  const hingeBlend=MathUtils.smoothstep(level,0,.24);
  return [(target.height-source.height)*level*hingeBlend,dz*hingeBlend];
 }
 const surfaces=meshes.map(mesh=>{
  const geometry=mesh.geometry;
  const rest=new Float32Array(geometry.getAttribute('position').array);
  const shading=new Float32Array(geometry.getAttribute('normal').array);
  const changes=new Float32Array(rest.length/3*5);
  const step=.001;
  for(let i=0,j=0;i<rest.length;i+=3,j+=5){
   const y=rest[i+1],z=rest[i+2];
   if(y<=headrestHinge)continue;
   const [dy,dz]=displacement(y,z);
   const [dyBefore,dzBefore]=displacement(y-step,z);
   const [dyAfter,dzAfter]=displacement(y+step,z);
   changes.set([dy,dz,(dyAfter-dyBefore)/(2*step),(dzAfter-dzBefore)/(2*step),
    (displacement(y,z+step)[1]-displacement(y,z-step)[1])/(2*step)],j);
  }
  // Both rest poses stay in the scene to retain their upholstery. Pick only
  // the one that is currently visible, including its full animated bounds.
  geometry.boundingBox!.expandByScalar(.25);
  geometry.boundingSphere!.radius+=.15;
  mesh.raycast=function(raycaster,hits){
   if(this.visible)Mesh.prototype.raycast.call(this,raycaster,hits);
  };
  return {mesh,rest,shading,changes};
 });

 return (weight:number,visible:boolean)=>{
  for(const {mesh,rest,shading,changes} of surfaces){
   mesh.visible=visible;
   if(!visible)continue;
   const vertices=mesh.geometry.getAttribute('position');
   const normals=mesh.geometry.getAttribute('normal');
   for(let vertex=0;vertex<vertices.count;vertex++){
    const i=vertex*3,y=rest[i+1],j=vertex*5;
    if(y<=headrestHinge)continue;
    vertices.setXYZ(vertex,rest[i],y+changes[j]*weight,rest[i+2]+changes[j+1]*weight);
    const yy=1+changes[j+2]*weight,zy=changes[j+3]*weight,zz=1+changes[j+4]*weight;
    const nx=shading[i]*yy*zz,ny=zz*shading[i+1]-zy*shading[i+2],nz=yy*shading[i+2];
    const length=Math.hypot(nx,ny,nz)||1;
    normals.setXYZ(vertex,nx/length,ny/length,nz/length);
   }
   vertices.needsUpdate=true;
   normals.needsUpdate=true;
  }
 };
}

export function prepareElisirHeadrests(model:Group){
 const corner=model.userData.variant==='elisir-corner';
 const depthOffset=corner?-.30:0;
 const meshes=model.children.filter((node):node is Mesh<BufferGeometry,Material|Material[]>=>node instanceof Mesh);
 const backs=referenceBacks(meshes,corner);
 if(backs.length!==(corner?3:2))throw Error('Elisir headrests missing');
 const modules:SeatModule[]=backs.map((bounds,index)=>{
  const side:SeatSide=corner&&index===1?'center':(index===0)!==Boolean(model.userData.mirrored)?'left':'right';
  return {bounds,side,meshes:[],backs:[],seatWidth:{left:Infinity,right:-Infinity}};
 });

 const selections=meshes.map(mesh=>{
  const geometry=mesh.geometry,index=geometry.getIndex()!;
  const identify=connectedParts(geometry);
  const selection=new Map<Bounds,{module:SeatModule;region:SeatRegion}|null>();
  for(const vertex of index.array){
   const part=identify(vertex);
   if(selection.has(part))continue;
   const region=regionForPart(part,-.037+depthOffset);
   const center=(part.left+part.right)/2;
   const margin=region==='seat'?.16:.11;
   let module=modules.filter(({bounds})=>part.left>=bounds.left-margin&&part.right<=bounds.right+margin)
    .sort((a,b)=>Math.abs(center-(a.bounds.left+a.bounds.right)/2)-Math.abs(center-(b.bounds.left+b.bounds.right)/2))[0];
   // The straight asset packs some of the folded headrest's inner edge into
   // the neighboring mesh. Keep these narrow strips with the folded back.
   if(!corner&&region==='back'&&mesh.name==='FTE20_5'&&part.left>=-.03
      &&part.right<=.036&&part.bottom>=.57&&part.top<=.724)module=modules[0];
   selection.set(part,region&&module?{module,region}:null);
   if(!module||part.right-part.left<.52)continue;
   if(region==='back'&&part.top>=module.bounds.top-.025&&part.bottom<.37){
    const current=module.backShell;
    if(!current||part.right-part.left>current.right-current.left)module.backShell=part;
   }
   if(region==='seat'&&part.bottom<.26&&part.top>.39&&part.front-part.back>.45){
    const current=module.seatShell;
    if(!current||part.top>current.top||part.top===current.top&&part.right-part.left>current.right-current.left)module.seatShell=part;
   }
  }
  return {mesh,identify,selection};
 });

 for(const {mesh,identify,selection} of selections){
  const geometry=mesh.geometry,index=geometry.getIndex()!;
  const positions=geometry.getAttribute('position');
  const fixed:number[]=[];
  const grouped=geometry.groups.length>0;
  const groups=grouped?geometry.groups.slice():[{start:0,count:index.count,materialIndex:0}];
  const parts=modules.map(()=>({back:[] as number[],seat:[] as number[]}));
  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of groups){
   const first=fixed.length;
   for(let i=start;i<start+count;i+=3){
    const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const part=identify(face[0]);
    const match=mesh.userData.baseMaterialSlots[materialIndex]?null:selection.get(part);
    const shell=match?.region==='back'?match.module.backShell:undefined;
    // Keep loose arm-side fragments fixed when fitting the upholstered back.
    if(!match||shell&&(part.right<shell.left-.018||part.left>shell.right+.018)){
     fixed.push(...face);
     continue;
    }
    const moduleIndex=modules.indexOf(match.module);
    parts[moduleIndex][match.region].push(...face);
    if(match.region==='seat'&&part===match.module.seatShell){
     const width=match.module.seatWidth;
     // The chaise spreads outward in front of the arm. Fit its back to the
     // portion of the cushion that actually meets the back and arm.
     const chaise=corner&&moduleIndex===2;
     const limit=chaise?MathUtils.lerp(part.back,part.front,.46):part.front;
     for(const vertex of face){
      if(positions.getZ(vertex)>limit)continue;
      const x=positions.getX(vertex);
      width.left=Math.min(width.left,x);
      width.right=Math.max(width.right,x);
     }
    }
   }
   if(grouped&&fixed.length>first)geometry.addGroup(first,fixed.length-first,materialIndex);
  }
  geometry.setIndex(fixed);
  const originalMaterial=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
  parts.forEach((part,moduleIndex)=>{
   const entry=modules[moduleIndex];
   for(const region of ['back','seat'] as const){
    if(!part[region].length)continue;
    const section=new Mesh(partGeometry(geometry,part[region]),originalMaterial);
    section.name=`Elisir ${entry.side} ${region}`;
    section.userData={baseMaterialSlots:[false],caliaSeatSide:entry.side};
    section.castShadow=true;
    section.receiveShadow=true;
    model.add(section);
    entry.meshes.push(section);
    if(region==='back')entry.backs.push(section);
   }
  });
 }
 const raised=modules.find(module=>module.bounds.top>.85);
 if(!raised||modules.some(({backs,backShell,seatWidth})=>!backs.length||!backShell||seatWidth.right<=seatWidth.left)){
  throw Error('Elisir seat or headrest surface missing');
 }
 if(corner){
  const [,center,chaise]=modules;
  const join=(center.seatWidth.right+chaise.seatWidth.left)/2;
  // Close the seam from the inside edges. The arms, outer dimensions and
  // legs keep their factory positions, including in the mirrored layout.
  for(const mesh of meshes){
   if(mesh.name.startsWith('FTE20_'))closeSectionJoin(mesh,join,1,.012);
   if(mesh.name.startsWith('FTE30_'))closeSectionJoin(mesh,join,-1,.022);
  }
  for(const mesh of center.meshes){
   if(!center.backs.includes(mesh))closeSectionJoin(mesh,join,1,.019);
  }
  for(const mesh of chaise.meshes){
   if(!chaise.backs.includes(mesh))closeSectionJoin(mesh,join,-1,.027);
  }
 }
 for(let i=1;i<modules.length;i++){
  const previous=modules[i-1].seatWidth,next=modules[i].seatWidth;
  const seam=(previous.right+next.left)/2;
  if(corner){
   // Corner backs meet over the seat joint, leaving only the sewn edge.
   previous.right=Math.max(previous.right,seam+.008);
   next.left=Math.min(next.left,seam-.008);
  }else{
   previous.right=Math.min(previous.right,seam-.003);
   next.left=Math.max(next.left,seam+.003);
  }
 }
 for(const module of modules)fitWidth(module.backs,module.backShell!,module.seatWidth);
 return modules.map((module,index)=>{
  const startsRaised=module===raised;
  const donor=startsRaised?modules[0]:raised;
  const swapped=restPoseForSeat(donor,module,!corner||index===0);
  for(const mesh of swapped){
   mesh.visible=false;
   model.add(mesh);
  }
  const original=module.backs;
  const center=(module.seatWidth.left+module.seatWidth.right)/2;
  // Match the two factory contours through the middle of the motion so the
  // upper upholstery folds to the other pose while the seat and base stay put.
  const originalProfile=backProfile(original,center);
  const swappedProfile=backProfile(swapped,center);
  const animateOriginal=animateRestPose(original,originalProfile,swappedProfile);
  const animateSwapped=animateRestPose(swapped,swappedProfile,originalProfile);
  return {side:module.side,meshes:[...module.meshes,...swapped],move:(progress:number)=>{
   animateOriginal(progress,progress<.5);
   animateSwapped(1-progress,progress>=.5);
  }};
 });
}
