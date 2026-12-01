import {mkdir,readFile,writeFile} from 'node:fs/promises';
import JSZip from 'jszip';
import {Box3,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,Texture,Vector3} from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const archivePath=process.argv[2];
if(!archivePath)throw Error('Укажите путь к архиву Tables.zip.');
const archive=await JSZip.loadAsync(await readFile(archivePath));
const out=new URL('./public/tables/',import.meta.url);
await mkdir(out,{recursive:true});

globalThis.window={URL:{createObjectURL:()=>''}};
globalThis.FileReader=class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});}
};
const loader=new FBXLoader();
// The configurator supplies its own texture maps. Load only geometry from the FBX files.
loader.manager.addHandler(/./,{setPath(){return this;},load:()=>new Texture()});

const tables=[
 ['crescend','Crescend','base/base1.fbx','model/crescend1.fbx'],
 ['monaco','Monaco','base/base1.fbx','model/Monaco1.fbx'],
 ['mushroom','Mushroom','base/base1.fbx','models/table.fbx'],
 ['oklahoma','Oklahoma','base/base1.fbx','models/table.fbx'],
 ['neo','Neo','base/base.fbx','models/neo.fbx'],
];
const materials={
 top:new MeshStandardMaterial({name:'tabletop',color:'#d6cabc',roughness:.58}),
 support:new MeshStandardMaterial({name:'support',color:'#423b36',roughness:.5,metalness:.5}),
 connector:new MeshStandardMaterial({name:'connector',color:'#4b4540',roughness:.62}),
 fixedBlack:new MeshStandardMaterial({name:'fixed black tube',color:'#101010',roughness:.72,metalness:.1}),
};
async function readPart(directory,file) {
 const entry=archive.file(`Tables/${directory}/${file}`);
 if(!entry)throw Error(`В архиве отсутствует ${directory}/${file}.`);
 const root=loader.parse(await entry.async('arraybuffer'),'');
 root.updateMatrixWorld(true);
 return root;
}
function supportRole(id,name){
 if(id==='mushroom'&&name==='BOTTOM_SUBSTRATE001')return 'connector';
 if((id==='mushroom'&&name==='BOTTOM_GLASS001')||(id==='neo'&&name==='Obj_000002'))return 'top';
 // The two telescoping sections have a fixed black finish. Only the floor plate accepts a swatch.
 if(id==='neo'&&name!=='Obj_000003')return 'fixedBlack';
 return 'support';
}

function splitCrescendSupport(geometry){
 const source=geometry.index?geometry.toNonIndexed():geometry;
 const position=source.getAttribute('position');
 const faces=[[],[]];
 // The two columns end below the seam at 696.5 mm. The mounting plate starts above it.
 for(let i=0;i<position.count;i+=3){
  const plate=Math.min(position.getY(i),position.getY(i+1),position.getY(i+2))>.6965;
  faces[Number(plate)].push(i,i+1,i+2);
 }
 if(faces.some(points=>!points.length))throw Error('Не удалось выделить монтажную пластину Crescend.');
 return faces.map(points=>{
  const part=new BufferGeometry();
  for(const [name,attribute] of Object.entries(source.attributes)){
   const values=new Float32Array(points.length*attribute.itemSize);
   points.forEach((index,i)=>values.set(attribute.array.subarray(index*attribute.itemSize,(index+1)*attribute.itemSize),i*attribute.itemSize));
   part.setAttribute(name,new Float32BufferAttribute(values,attribute.itemSize));
  }
  return part;
 });
}

for(const [id,directory,baseFile,topFile] of tables){
 const [base,top]=await Promise.all([readPart(directory,baseFile),readPart(directory,topFile)]);
 const baseBox=new Box3().setFromObject(base,true);
 const topBox=new Box3().setFromObject(top,true);
 const modelBox=baseBox.clone().union(topBox);
 const center=modelBox.getCenter(new Vector3());
 const dimensions=modelBox.getSize(new Vector3());
 const model=new Group();
 model.name=directory;
 for(const [root,isTop] of [[base,false],[top,true]]){
  root.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const role=isTop?'top':supportRole(id,mesh.name);
   const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
   geometry.clearGroups();
   // Close the gap below Monaco's slab while retaining the original overall height.
   if(!isTop&&id==='monaco'){
    const verticalScale=(topBox.min.y-baseBox.min.y)/(baseBox.max.y-baseBox.min.y);
    geometry.translate(0,-baseBox.min.y,0).scale(1,verticalScale,1).translate(0,baseBox.min.y,0);
   }
   // The Mushroom finish is a single face. Place it just above its glass backing.
   if(isTop&&id==='mushroom')geometry.translate(0,baseBox.max.y-topBox.min.y+.15,0);
   geometry.translate(-center.x,-modelBox.min.y,-center.z).scale(.001,.001,.001);
   if(role==='top'||!geometry.getAttribute('uv')){
    const position=geometry.getAttribute('position');
    const uv=[];
    for(let i=0;i<position.count;i++){
     uv.push(.5+position.getZ(i)*1000/dimensions.z,.5-position.getX(i)*1000/dimensions.x);
    }
    geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
   }
   const split=id==='crescend'&&!isTop;
   const parts=split?splitCrescendSupport(geometry):[geometry];
   parts.forEach((partGeometry,index)=>{
    const part=new Mesh(mergeVertices(partGeometry),materials[role]);
    part.name=split&&index===1?'Mounting plate':mesh.name;
    part.userData.tableSurface=role;
    if(split&&index===1)part.userData.tableMountingPlate=true;
    model.add(part);
   });
  });
 }
 const bytes=await new GLTFExporter().parseAsync(model,{binary:true});
 await writeFile(new URL(`${id}.glb`,out),Buffer.from(bytes));
 const bounds=new Box3().setFromObject(model,true).getSize(new Vector3());
 console.log(`${id}: ${bounds.toArray().map(value=>Math.round(value*1000)).join(' × ')} mm`);
}
