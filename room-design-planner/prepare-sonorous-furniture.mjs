import {readFile,writeFile,mkdir} from 'node:fs/promises';
import JSZip from 'jszip';
import {Box3,Float32BufferAttribute,Group,Matrix4,Mesh,MeshStandardMaterial,Texture,Vector3} from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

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
 support:new MeshStandardMaterial({name:'Metal',color:'#484643',roughness:.48,metalness:.45}),
 connector:new MeshStandardMaterial({name:'Mounting plate',color:'#393838',roughness:.58}),
 glassBacking:new MeshStandardMaterial({name:'Glass backing',color:'#315d3d',roughness:.16,metalness:.16,emissive:'#1d3b28',emissiveIntensity:.4}),
 reflector:new MeshStandardMaterial({name:'Mirror',color:'#d9d9d7',roughness:.06,metalness:1}),
 body:new MeshStandardMaterial({name:'Body',color:'#494644',roughness:.51}),
 front:new MeshStandardMaterial({name:'Front',color:'#d4cac2',roughness:.3}),
};
const casework=[
 ['bs-rnd','Bedsides/BS-RND/models/model.fbx',['Object2029365822']],
 ['klbs-42','Bedsides/KLBS-42/models/models.fbx',['Object2029365820']],
 ['klbs-42s','Bedsides/KLBS-42S/models/model.fbx',['Object2029365821']],
];
const shelves=['SS-ATL','SS-ATL-XL','SS-NX100150','SS-NX120205','SS-NX150150','SS-NX150250','SS-NX40200'];
const tables=[
 ['bistro-lift','Bistro_lift/models/main.fbx','Bistro_lift/base/main.fbx',null],
 ['cone-1','Cone1/models/main.fbx','Cone1/base/main.fbx',['TOP_CERAMIC','Object2029364844'],['BOTTOM_GLASS']],
 ['cone-2','Cone2/models/main.fbx','Cone2/base/main.fbx',['TOP_CERAMIC001','Object2029364845'],['BOTTOM_GLASS001']],
 ['jetty','Jetty/models/main.fbx','Jetty/base/main.fbx',null],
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

async function emit(id,parts,{verticalFinish=false}={}){
 const bounds=new Box3();
 for(const {geometry} of parts)bounds.union(geometry.boundingBox);
 const center=bounds.getCenter(new Vector3());
 const size=bounds.getSize(new Vector3());
 if(!parts.length||size.toArray().some(value=>!(value>0)))throw Error('Некорректные размеры '+id);
 const scene=new Group();
 scene.name=id;
 for(const {geometry,name,role} of parts){
  geometry.translate(-center.x,-bounds.min.y,-center.z);
  if(role==='top'||!geometry.getAttribute('uv')){
   const position=geometry.getAttribute('position');
   const uv=[];
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(verticalFinish)uv.push(.5+x/size.x,y/size.y);
    else uv.push(.5+z/size.z,.5-x/size.x);
   }
   geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  }
  geometry.scale(.001,.001,.001);
  const mesh=new Mesh(mergeVertices(geometry),materials[role]);
  mesh.name=name;
  mesh.userData.tableSurface=role;
  scene.add(mesh);
 }
 const glb=await new GLTFExporter().parseAsync(scene,{binary:true});
 await writeFile(new URL(id+'.glb',out),Buffer.from(glb));
 console.log(id,size.toArray().map(Math.round).join(' × '),parts.map(({role})=>role).join(', '));
}

const as=(parts,role)=>parts.map(part=>({...part,role}));
for(const [id,path,front] of casework){
 await emit(id,(await meshes(path)).map(part=>({...part,role:front.includes(part.name)?'front':'body'})));
}
for(const id of shelves)await emit(id.toLowerCase(),as(await meshes('Shelves/models/'+id+'.fbx'),'support'));
for(const [id,path,names] of [
 ['anchor','Anchor/models/model.fbx',['Object2029365815']],
 ['axis-duo','Axis_Duo/models/model.fbx',['Object2029365817','Object2029365818']],
 ['swing','Swing/models/soft.fbx',['Object2029365816']],
]){
 await emit(id,(await meshes('console/'+path)).map(part=>({...part,role:names.includes(part.name)?'top':'support'})));
}
await emit('core-mirror',(await meshes('mirrors/Core/models/main.fbx',new Matrix4().makeRotationX(Math.PI/2)))
 .map(part=>({...part,role:part.name==='Object214'?'reflector':'top'})),{verticalFinish:true});
for(const [id,top,base,finished,backing=[],fixed=[]] of tables){
 const rotation=id==='ct-set-dvr-b'?new Matrix4().makeRotationY(Math.PI/2):undefined;
 const upper=await meshes('tables/'+top,rotation);
 if(finished?.some(name=>!upper.some(part=>part.name===name)))throw Error('Не найдена отделываемая поверхность '+id);
 const parts=upper.map(part=>({...part,role:backing.includes(part.name)?'glassBacking':
  fixed.includes(part.name)?'connector':!finished||finished.includes(part.name)?'top':'support'}));
 if(base)parts.push(...as(await meshes('tables/'+base),'support'));
 await emit(id,parts);
}
for(const article of ['ES80D','ES90D','ES91D'])await emit(article.toLowerCase(),as(await meshes('tables/'+article+'/models/main.fbx'),'body'));
