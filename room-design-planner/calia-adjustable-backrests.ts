import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,type Group} from 'three';
import {taylorMeshParts} from './calia-taylor-sliding-seat-mesh';
import {prepareParideHinge} from './calia-paride-hinge';

type BackrestBounds=ReturnType<ReturnType<typeof taylorMeshParts>>;
type Backrest={ bounds:BackrestBounds; meshes:Mesh[]; alongReturn:boolean };

function center({left,right}:BackrestBounds){return (left+right)/2;}

function matchesSeat(piece:BackrestBounds,seat:BackrestBounds){
 return piece.left>=seat.left-.018&&piece.right<=seat.right+.018;
}

function inBackrestFrame(bounds:BackrestBounds,alongReturn:boolean):BackrestBounds{
 if(!alongReturn)return bounds;
 return {left:bounds.back,right:bounds.front,bottom:bounds.bottom,top:bounds.top,back:-bounds.right,front:-bounds.left};
}

export type CaliaAdjustableBackrestModel='nicolas'|'paride';
type BackrestPosition=(x:number,y:number,z:number)=>[number,number,number];

function nicolasRaisedPosition({bounds,alongReturn}:Backrest,reclined:boolean):BackrestPosition{
 // Rotate the padded cap around its fold, including its underside.
 const hingeZ=bounds.back+(reclined?.345:.348);
 const hingeY=reclined?.611:.695;
 const backrestAngle=reclined?.31:0;
 const backrestSin=Math.sin(backrestAngle), backrestCos=Math.cos(backrestAngle);
 const tilt=reclined?.72:.84;
 return (x,y,z)=>{
  const height=y-hingeY,distance=(alongReturn?-x:z)-hingeZ;
  const localHeight=height*backrestCos+distance*backrestSin;
  const localDepth=distance*backrestCos-height*backrestSin;
  const acrossFold=-localDepth+.38*localHeight;
  // Keep the rear deck fixed, including the detached triangles in the wide model.
  const aboveFrame=MathUtils.smoothstep(localHeight,reclined?-.148:-.120,-.117);
  const angle=tilt*MathUtils.smoothstep(acrossFold,.018,.118)*aboveFrame;
  const sine=Math.sin(angle), cosine=Math.cos(angle);
  const raisedHeight=hingeY+height*cosine-distance*sine;
  const raisedDepth=hingeZ+height*sine+distance*cosine;
  return [alongReturn?-raisedDepth:x,raisedHeight,alongReturn?z:raisedDepth];
 };
}

export function makeBackrest(source:BufferGeometry,indices:number[],raisedPosition?:BackrestPosition){
 const geometry=new BufferGeometry();
 const positions:number[]=[],normals:number[]=[],raised:number[]=[];
 const vertices=new Map<number,number>();
 const position=source.getAttribute('position'),normal=source.getAttribute('normal');
 const triangles=indices.map(original=>{
  const existing=vertices.get(original);
  if(existing!==undefined)return existing;
  const vertex=positions.length/3;
  vertices.set(original,vertex);
  const x=position.getX(original), y=position.getY(original), z=position.getZ(original);
  positions.push(x,y,z);
  normals.push(normal.getX(original),normal.getY(original),normal.getZ(original));
  return vertex;
 });
 geometry.setIndex(triangles);
 geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
 geometry.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
 if(raisedPosition){
  for(let i=0;i<positions.length;i+=3)raised.push(...raisedPosition(positions[i],positions[i+1],positions[i+2]));
  const raisedPositions=new Float32BufferAttribute(raised,3);
  const restPositions=geometry.getAttribute('position'),restNormals=geometry.getAttribute('normal');
  geometry.setAttribute('position',raisedPositions);
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  geometry.morphAttributes.position=[raisedPositions];
  geometry.morphAttributes.normal=[geometry.getAttribute('normal')];
  geometry.setAttribute('position',restPositions);
  geometry.setAttribute('normal',restNormals);
 }
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 return geometry;
}

function prepareSection(group:Group,model:CaliaAdjustableBackrestModel,reclined:boolean,hasCornerBack:boolean){
 const sources=group.children.filter((node):node is Mesh=>node instanceof Mesh).map(mesh=>({
  mesh,piece:taylorMeshParts(mesh.geometry),
 }));
 const backrests:Backrest[]=[];
 const paride=model==='paride';
 for(const {mesh,piece} of sources){
  const count=mesh.geometry.getAttribute('position').count;
  for(const pieceBounds of new Set(Array.from({length:count},(_,vertex)=>piece(vertex)))){
   const alongReturn=hasCornerBack&&pieceBounds.right>.74&&pieceBounds.left>.20&&pieceBounds.front>.40;
   const bounds=inBackrestFrame(pieceBounds,alongReturn);
   const isBackrest=paride
    ? bounds.bottom>=.235&&bounds.bottom<=.26&&bounds.top>=.768&&bounds.front-bounds.back>=.24&&bounds.right-bounds.left>=.60
    : bounds.bottom>=.32&&bounds.bottom<=.43&&bounds.top>=.748&&bounds.back<=-.48&&bounds.right-bounds.left>=.52;
   if(!isBackrest)continue;
   const existing=backrests.find(backrest=>backrest.alongReturn===alongReturn&&Math.abs(center(backrest.bounds)-center(bounds))<.12);
   if(!existing)backrests.push({bounds,meshes:[],alongReturn});
   else if(bounds.back<existing.bounds.back)existing.bounds=bounds;
  }
 }
 backrests.sort((a,b)=>center(a.bounds)-center(b.bounds));

 for(const {mesh,piece} of sources){
  const {geometry}=mesh;
  const index=geometry.getIndex()!;
  const fabricFaces=new Map<Backrest,number[]>();
  const fixedFaces:number[]=[];
  const materialGroups=[...geometry.groups];
  const ranges=materialGroups.length?materialGroups:[{start:0,count:index.count,materialIndex:0}];
  const slots=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of ranges){
   const fixedStart=fixedFaces.length;
   for(let face=start;face<start+count;face+=3){
    const a=index.getX(face), b=index.getX(face+1), c=index.getX(face+2);
    const bounds=piece(a);
    const seat=!mesh.userData.baseMaterialSlots[materialIndex]&&bounds.bottom>=(paride?.235:.32)&&bounds.top>=(paride?.54:.40)
     ?backrests.find(({bounds:seat,alongReturn})=>{
      const candidate=inBackrestFrame(bounds,alongReturn);
      const inDepth=paride
       ? candidate.front<=seat.front+.025&&candidate.back>=seat.back-.020
       : candidate.front<=.025;
      return inDepth&&matchesSeat(candidate,seat);
     }):undefined;
    if(!seat){fixedFaces.push(a,b,c);continue;}
    const indices=fabricFaces.get(seat)??[];
    indices.push(a,b,c);
    fabricFaces.set(seat,indices);
   }
   if(fixedFaces.length>fixedStart)geometry.addGroup(fixedStart,fixedFaces.length-fixedStart,materialIndex);
  }
  geometry.setIndex(fixedFaces);
  for(const [seat,indices] of fabricFaces){
   const raisedPosition=paride?undefined:nicolasRaisedPosition(seat,reclined);
   const backrest=new Mesh(makeBackrest(geometry,indices,raisedPosition),slots[0]);
   backrest.castShadow=mesh.castShadow;
   backrest.receiveShadow=mesh.receiveShadow;
   backrest.userData.baseMaterialSlots=[false];
   group.add(backrest);
   seat.meshes.push(backrest);
  }
 }
 return backrests.filter(({meshes})=>meshes.length>0).map(seat=>{
  if(paride)return prepareParideHinge(group,seat.meshes,seat.bounds.back);
  return {meshes:seat.meshes,move:(progress:number)=>{
   for(const mesh of seat.meshes)mesh.morphTargetInfluences![0]=progress;
  }};
 });
}

export function prepareCaliaAdjustableBackrests(object:Group,model:CaliaAdjustableBackrestModel,parts?:readonly {file:string}[]){
 const sections=parts?object.children as Group[]:[object];
 return sections.flatMap((section,index)=>{
  const file=parts?.[index]?.file??'';
  const reclined=/(?:174|u80)_a\.3ds$/.test(file);
  return prepareSection(section,model,reclined,file.endsWith('f5559011.3ds'));
 })
  .map(({meshes,move},id)=>{
   for(const mesh of meshes)mesh.userData.caliaHeadrest=id;
   return {id,meshes,move,progress:0};
  });
}
