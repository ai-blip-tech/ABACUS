import {readFile,writeFile,mkdir} from 'node:fs/promises';
import JSZip from 'jszip';
import {AnimationClip,Box3,Float32BufferAttribute,Group,Matrix4,Mesh,MeshStandardMaterial,QuaternionKeyframeTrack,Texture,Vector3,VectorKeyframeTrack} from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

import {eklipseTimes,pairEklipsePoses} from './eklipse-animation.mjs';
import {connectedTableGeometry,copyTriangles,fixedBlackTubeFinish} from './table-supplier-geometry.mjs';

const archivePath=process.argv[2];
if(!archivePath)throw Error('Укажите архив sonorous.zip.');
const archive=await JSZip.loadAsync(await readFile(archivePath));
const out=new URL('./public/tables/',import.meta.url);
await mkdir(out,{recursive:true});

globalThis.window={URL:{createObjectURL:()=>''}};
globalThis.FileReader=class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});}
};
const loader=new FBXLoader();
loader.manager.addHandler(/./,{setPath(){return this;},load:()=>new Texture()});
const materials={
 top:new MeshStandardMaterial({name:'Finish',color:'#d6cabc',roughness:.58}),
 cladding:new MeshStandardMaterial({name:'Cladding',color:'#d6cabc',roughness:.58}),
 facade:new MeshStandardMaterial({name:'Drawer front',color:'#d4cac2',roughness:.3}),
 fixedBlack:new MeshStandardMaterial(fixedBlackTubeFinish),
 support:new MeshStandardMaterial({name:'Metal',color:'#484643',roughness:.48,metalness:.45}),
 connector:new MeshStandardMaterial({name:'Mounting plate',color:'#393838',roughness:.58}),
 glassBacking:new MeshStandardMaterial({name:'Glass backing',color:'#315d3d',roughness:.16,metalness:.16,emissive:'#1d3b28',emissiveIntensity:.4}),
 reflector:new MeshStandardMaterial({name:'Mirror',color:'#d9d9d7',roughness:.06,metalness:1}),
 body:new MeshStandardMaterial({name:'Body',color:'#494644',roughness:.51}),
 front:new MeshStandardMaterial({name:'Front',color:'#d4cac2',roughness:.3}),
};
const casework=[
 ['bs-rnd','Bedsides/BS-RND/models/model.fbx','Object2029365822'],
 ['klbs-42','Bedsides/KLBS-42/models/models.fbx','Object2029365820'],
 ['klbs-42s','Bedsides/KLBS-42S/models/model.fbx','Object2029365821'],
];
const shelves=['SS-ATL','SS-ATL-XL','SS-NX100150','SS-NX120205','SS-NX150150','SS-NX150250','SS-NX40200'];
const tables=[
 ['bistro-lift','Bistro_lift/models/main.fbx','Bistro_lift/base/main.fbx',null],
 ['cone-1','Cone1/models/main.fbx','Cone1/base/main.fbx',['TOP_CERAMIC','Object2029364844'],['BOTTOM_GLASS']],
 ['cone-2','Cone2/models/main.fbx','Cone2/base/main.fbx',['TOP_CERAMIC001','Object2029364845'],['BOTTOM_GLASS001']],
 ['jetty','Jetty/models/main.fbx','Jetty/base/main.fbx',null],
 ['kalliope','KALLIOPE COFFEE TABLE/models/model.fbx',null,['Object004'],['Object003']],
 ['linus','LINUS SIDE TABLE/models/model.fbx',null,['Object002'],['Object001']],
 ['ct-msh','CT-MSH/models/ct.fbx',null,['TOP_CERAMI'],[],['TOP_SUPPOR']],
 ['ct-plt-set-a','CT-PLT-SET-A/models/main.fbx',null,[]],
 ['ct-plt-set-b','CT-PLT-SET-B/models/main.fbx',null,[]],
 ['ct-set-dvr-a','CT-SET-DVR-A/models/DVR.fbx',null,['Rectangle003'],['Rectangle063'],['TOP_WOOD_S001']],
 ['ct-set-dvr-b','CT-SET-DVR-B/models/CT-SET-DVR-B.fbx',null,['TOP_GLASS'],[],['TOP_GL_009','TOP_WO_012']],
 ['ct-set-dvr-c','CT-SET-DVR-C/models/DVR-C.fbx',null,['Cylinder002'],['Cylinder003'],['Cylinder0','Object2029365802']],
 ['ct-set-pebble-a','CT-SET-PEBBLE/models/01.fbx',null,['Object2029365809'],[],['Circle002']],
 ['ct-set-pebble-b','CT-SET-PEBBLE/models/02.fbx',null,['Object2029365810'],[],['Circle003']],
 ['ct-set-pebble-c','CT-SET-PEBBLE/models/03.fbx',null,['Object2029365811'],[],['Circle004']],
 ['ct-sr','CT-SR/models/main.fbx',null,['Object2029365807'],[],['Object2029365808']],
];

async function meshes(path,transform=new Matrix4()){
 const source=archive.file('sonorous/models/'+path);
 if(!source)throw Error('В архиве отсутствует '+path);
 const root=loader.parse(await source.async('arraybuffer'),'');
 root.updateMatrixWorld(true);
 return root.getObjectsByProperty('isMesh',true).map(mesh=>{
  const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(transform);
  geometry.clearGroups();
  geometry.computeBoundingBox();
  return {name:mesh.name,geometry};
 });
}

function stackedTabletop(id, parts) {
 // Bistro Lift exports coincident copies of both plates. Keep one mesh per plate.
 const sameArray=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
 const unique=parts.filter(({geometry},index)=>!parts.slice(0,index).some(({geometry:previous})=>
  sameArray(geometry.getAttribute('position').array,previous.getAttribute('position').array)&&
  sameArray(geometry.index?.array??[],previous.index?.array??[]),
 ));
 if(unique.length===1)return as(unique,'top');

 const [bottom,top]=unique.sort((a,b)=>a.geometry.boundingBox.min.y-b.geometry.boundingBox.min.y);
 if(unique.length!==2||bottom.geometry.boundingBox.max.y>top.geometry.boundingBox.min.y+.05){
  throw Error('Не удалось разложить столешницу на слои: '+id);
 }
 return [{...bottom,role:'glassBacking'},{...top,role:'top'}];
}

function splitAnchorTop(part) {
 // The two Anchor plates share a seam in one FBX mesh. Route each seam cap to its own plate.
 const {geometry,name}=part;
 const source=geometry.index?geometry.toNonIndexed():geometry;
 const position=source.getAttribute('position');
 const {min,max}=geometry.boundingBox;
 const seam=(min.y+max.y)/2;
 const tolerance=.01;
 const lower=[],upper=[];
 for(let i=0;i<position.count;i+=3){
  const a=position.getY(i),b=position.getY(i+1),c=position.getY(i+2);
  const bottom=Math.min(a,b,c),top=Math.max(a,b,c);
  let layer;
  if(bottom>=seam-tolerance&&top<=seam+tolerance){
   const ux=position.getX(i+1)-position.getX(i);
   const uz=position.getZ(i+1)-position.getZ(i);
   const vx=position.getX(i+2)-position.getX(i);
   const vz=position.getZ(i+2)-position.getZ(i);
   layer=uz*vx-ux*vz>=0?lower:upper;
  }else if(top<=seam+tolerance){
   layer=lower;
  }else if(bottom>=seam-tolerance){
   layer=upper;
  }else{
   throw Error('Геометрия столешницы Anchor пересекает шов между слоями.');
  }
  layer.push(i,i+1,i+2);
 }
 if(!lower.length||!upper.length)throw Error('Не удалось выделить два слоя столешницы Anchor.');
 return [
  {geometry:copyTriangles(source,lower),name:name+' Glass backing',role:'glassBacking'},
  {geometry:copyTriangles(source,upper),name:name+' Finish',role:'top'},
 ];
}

function bistroSupport(parts) {
 const shells=parts.flatMap(({geometry})=>connectedTableGeometry(geometry,.001));
 for(const shell of shells)shell.computeBoundingBox();
 const area=geometry=>{
  const {min,max}=geometry.boundingBox;
  return (max.x-min.x)*(max.z-min.z);
 };
 const ordered=shells.sort((a,b)=>area(b)-area(a));
 const [foot,...fixed]=ordered;
 if(!foot||!fixed.some(shell=>shell.boundingBox.max.y>foot.boundingBox.max.y)){
  throw Error('Не удалось выделить нижнюю пятку и трубу Bistro Lift.');
 }
 return [
  {geometry:foot,name:'Foot plate',role:'support'},
  ...fixed.map((geometry,index)=>({geometry,name:`Fixed support ${index+1}`,role:'fixedBlack'})),
 ];
}

function boxParts(parts) {
 return parts.flatMap(({geometry,name})=>{
  const source=geometry.index?geometry.toNonIndexed():geometry;
  const position=source.getAttribute('position');
  const underside=[];
  const cladding=[];
  for(let i=0;i<position.count;i+=3){
   const y=Math.max(position.getY(i),position.getY(i+1),position.getY(i+2));
   const faces=y<geometry.boundingBox.min.y+.001?underside:cladding;
   faces.push(i,i+1,i+2);
  }
  if(!underside.length||!cladding.length)throw Error('Не удалось выделить обшивку и дно Box: '+name);
  return [
   {geometry:copyTriangles(source,cladding),name:`${name} cladding`,role:'cladding'},
   {geometry:copyTriangles(source,underside),name:`${name} underside`,role:'body'},
  ];
 });
}

function addCladdingUvs(geometry,size) {
 const position=geometry.getAttribute('position');
 const a=new Vector3(),b=new Vector3(),c=new Vector3();
 const uv=[];
 for(let i=0;i<position.count;i+=3){
  a.fromBufferAttribute(position,i);
  b.fromBufferAttribute(position,i+1).sub(a);
  c.fromBufferAttribute(position,i+2).sub(a);
  b.cross(c);
  const nx=Math.abs(b.x),ny=Math.abs(b.y),nz=Math.abs(b.z);
  for(let vertex=i;vertex<i+3;vertex++){
   const x=position.getX(vertex),y=position.getY(vertex)-size.y/2,z=position.getZ(vertex);
   if(ny>=nx&&ny>=nz)uv.push(.5+z/size.z,.5-x/size.x);
   else if(nx>=nz)uv.push(.5+z/size.z,.5+y/size.x);
   else uv.push(.5+y/size.z,.5-x/size.x);
  }
 }
 geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
}

async function emit(id,parts,{verticalFinish=false}={}){
 const bounds=new Box3();
 for(const {geometry} of parts){
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  bounds.union(geometry.boundingBox);
 }
 const center=bounds.getCenter(new Vector3());
 const size=bounds.getSize(new Vector3());
 if(!parts.length||size.toArray().some(value=>!(value>0)))throw Error('Некорректные размеры '+id);
 const scene=new Group();
 scene.name=id;
 const tracks=[];
 for(const {geometry,name,role,motion} of parts){
  geometry.translate(-center.x,-bounds.min.y,-center.z);
  if(role==='cladding'||role==='facade')addCladdingUvs(geometry,size);
  else if(role==='top'||role==='shelf'||!geometry.getAttribute('uv')){
   const position=geometry.getAttribute('position');
   const uv=[];
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(verticalFinish)uv.push(.5+x/size.x,y/size.y);
    else uv.push(.5+z/size.z,.5-x/size.x);
   }
   geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  }
  const pivot=new Vector3();
  if(motion){
   geometry.computeBoundingBox();
   geometry.boundingBox.getCenter(pivot);
   geometry.translate(-pivot.x,-pivot.y,-pivot.z);
  }
  geometry.scale(.001,.001,.001);
  const mesh=new Mesh(mergeVertices(geometry),materials[role==='shelf'?'front':role]);
  mesh.name=name;
  mesh.userData.tableSurface=role;
  if(motion){
   mesh.position.copy(pivot).multiplyScalar(.001);
   tracks.push(new VectorKeyframeTrack(name+'.position',eklipseTimes,motion.flatMap(({translation})=>
    pivot.clone().add(translation).multiplyScalar(.001).toArray(),
   )));
   tracks.push(new QuaternionKeyframeTrack(name+'.quaternion',eklipseTimes,motion.flatMap(({rotation})=>rotation.toArray())));
  }
  scene.add(mesh);
 }
 const animations=tracks.length?[new AnimationClip('Open',1,tracks)]:[];
 const glb=await new GLTFExporter().parseAsync(scene,{binary:true,animations});
 await writeFile(new URL(id+'.glb',out),Buffer.from(glb));
 console.log(id,size.toArray().map(Math.round).join(' × '),parts.map(({role})=>role).join(', '));
}

const as=(parts,role)=>parts.map(part=>({...part,role}));
for(const [id,path,upperName] of casework){
 const parts=await meshes(path);
 const upper=parts.find(part=>part.name===upperName);
 if(!upper)throw Error('Не найдена верхняя часть тумбы '+id);
 const frame=as(parts.filter(part=>part!==upper),'support');
 if(id==='bs-rnd'){
  await emit(id,[...frame,{...upper,role:'top'}]);
  continue;
 }
 // The Klee exporter joins the top, drawer enclosure, and optional lower shelf in one mesh.
 const shells=connectedTableGeometry(upper.geometry,.001);
 for(const shell of shells)shell.computeBoundingBox();
 const topHeight=upper.geometry.boundingBox.max.y;
 const top=shells.find(shell=>Math.abs(shell.boundingBox.max.y-topHeight)<.001);
 if(!top)throw Error('Не удалось выделить столешницу тумбы '+id);
 const {min,max}=top.boundingBox;
 const sides=shells.filter(({boundingBox})=>boundingBox.max.y-boundingBox.min.y>30);
 // The drawer front is the vertical shell proud of the top outline, across the gap at positive X.
 const drawer=sides.find(({boundingBox})=>boundingBox.min.x>max.x&&boundingBox.max.x>max.x+1);
 const rear=sides.find(({boundingBox})=>boundingBox.max.x<(min.x+max.x)/2);
 if(!drawer||!rear)throw Error('Не удалось выделить фасад и заднюю панель тумбы '+id);
 const shelf=id==='klbs-42s'
  ?shells.find(({boundingBox})=>boundingBox.max.y<drawer.boundingBox.min.y-20)
  :undefined;
 if(id==='klbs-42s'&&!shelf)throw Error('Не удалось выделить нижнюю полку Klee S.');
 const partsWithFinishes=shells.map((geometry,index)=>({
  geometry,name:`${upper.name} ${index+1}`,
  role:geometry===top?'top':geometry===drawer?'facade':geometry===rear?'body':geometry===shelf?'shelf':
   sides.includes(geometry)?'cladding':'front',
 }));
 await emit(id,[...frame,...partsWithFinishes]);
}
for(const id of shelves)await emit(id.toLowerCase(),as(await meshes('Shelves/models/'+id+'.fbx'),'support'));
for(const [id,path,names] of [
 ['anchor','Anchor/models/model.fbx',['Object2029365815','Shape001']],
 ['axis-duo','Axis_Duo/models/model.fbx',['Object2029365817','Object2029365818']],
 ['swing','Swing/models/soft.fbx',['Object2029365816','Object2029365817']],
]){
 const parts=await meshes('console/'+path);
 const top=parts.filter(part=>names.includes(part.name));
 if(!top.length)throw Error('Не найдена столешница консоли '+id);
 const support=as(parts.filter(part=>!top.includes(part)),'support');
 const layers=id==='anchor'&&top[0].name==='Shape001'?splitAnchorTop(top[0]):
  id==='swing'?stackedTabletop(id,top):as(top,'top');
 await emit(id,[...support,...layers]);
}
await emit('core-mirror',(await meshes('mirrors/Core/models/main.fbx',new Matrix4().makeRotationX(Math.PI/2)))
 .map(part=>({...part,role:part.name==='Object214'?'reflector':'top'})),{verticalFinish:true});
for(const [id,top,base,finished,backing=[],fixed=[]] of tables){
 const rotation=id==='ct-set-dvr-b'?new Matrix4().makeRotationY(Math.PI/2):undefined;
 const upper=await meshes('tables/'+top,rotation);
 if(finished?.some(name=>!upper.some(part=>part.name===name)))throw Error('Не найдена отделываемая поверхность '+id);
 const parts=id==='bistro-lift'||id==='jetty'?stackedTabletop(id,upper):
  upper.map(part=>({...part,role:backing.includes(part.name)?'glassBacking':
  fixed.includes(part.name)?'connector':!finished||finished.includes(part.name)?'top':'support'}));
 if(base){
  const support=await meshes('tables/'+base);
  parts.push(...(id==='bistro-lift'?bistroSupport(support):as(support,'support')));
 }
 await emit(id,parts);
}
for(const article of ['ES80D','ES90D','ES91D'])await emit(article.toLowerCase(),boxParts(await meshes('tables/'+article+'/models/main.fbx')));
// table_fold duplicates the closed pose in the supplier archive.
const eklipseClosed=await meshes('tables/Eklipse/model/table_close.fbx');
const eklipseOpen=await meshes('tables/Eklipse/model/table_unfold.fbx');
await emit('eklipse-close',pairEklipsePoses(eklipseClosed,eklipseOpen));
