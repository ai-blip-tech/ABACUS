import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,Vector3} from 'three';
import {closeSeatMiddle} from './calia-taylor-sliding-seat-mesh';

type Panel={ positions:number[]; normals:number[]; indices:number[] };

function emptyPanel():Panel{return {positions:[],normals:[],indices:[]};}

// Cut a joined upholstery mesh along the fold and cover its two exposed faces.
export function splitCaliaUpholsteryAtFold(cloth:Mesh[],foldY:number,foldZ:number,slope:number){
 const fixed=emptyPanel(), cushion=emptyPanel();
 const cosine=slope/Math.hypot(1,slope), sine=1/Math.hypot(1,slope);
 for(const mesh of cloth){
  const points=mesh.geometry.getAttribute('position'), normals=mesh.geometry.getAttribute('normal');
  const index=mesh.geometry.getIndex()!;
  const positions:number[]=[], directions:number[]=[];
  for(let i=0;i<points.count;i++){
   const y=points.getY(i)-foldY,z=points.getZ(i)-foldZ;
   const ny=normals.getY(i),nz=normals.getZ(i);
   const distance=y*sine+z*cosine;
   positions.push(points.getX(i),y*cosine-z*sine,Math.abs(distance)<1e-7?0:distance);
   directions.push(normals.getX(i),ny*cosine-nz*sine,ny*sine+nz*cosine);
  }

  const intersections=new Map<string,number>();
  const normal=new Vector3();
  function intersect(a:number,b:number,from:number,to:number){
   const key=a<b?`${a}:${b}`:`${b}:${a}`;
   const existing=intersections.get(key);
   if(existing!==undefined)return existing;
   const vertex=positions.length/3;
   const t=from/(from-to);
   intersections.set(key,vertex);
   positions.push(MathUtils.lerp(positions[a*3],positions[b*3],t),MathUtils.lerp(positions[a*3+1],positions[b*3+1],t),0);
   normal.set(
    MathUtils.lerp(directions[a*3],directions[b*3],t),
    MathUtils.lerp(directions[a*3+1],directions[b*3+1],t),
    MathUtils.lerp(directions[a*3+2],directions[b*3+2],t),
   ).normalize();
   directions.push(normal.x,normal.y,normal.z);
   return vertex;
  }

  for(const [output,side] of [[fixed,-1],[cushion,1]] as const){
   const local=new Map<number,number>();
   function useVertex(source:number){
    const existing=local.get(source);
    if(existing!==undefined)return existing;
    const vertex=output.positions.length/3, offset=source*3;
    output.positions.push(positions[offset],positions[offset+1],positions[offset+2]);
    output.normals.push(directions[offset],directions[offset+1],directions[offset+2]);
    local.set(source,vertex);
    return vertex;
   }
   for(let i=0;i<index.count;i+=3){
    const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const polygon:number[]=[];
    for(let j=0;j<3;j++){
     const a=face[j],b=face[(j+1)%3];
     const from=positions[a*3+2],to=positions[b*3+2];
     if(from*side>=0)polygon.push(useVertex(a));
     if(from*to<0)polygon.push(useVertex(intersect(a,b,from,to)));
    }
    for(let j=1;j<polygon.length-1;j++)output.indices.push(polygon[0],polygon[j],polygon[j+1]);
   }
  }
 }

 function geometry(panel:Panel,sign:number){
  const {positions,normals,indices}=panel;
  closeSeatMiddle(positions,normals,indices,sign,2);
  for(let i=0;i<positions.length;i+=3){
   const y=positions[i+1],z=positions[i+2];
   positions[i+1]=foldY+y*cosine+z*sine;
   positions[i+2]=foldZ-y*sine+z*cosine;
   const ny=normals[i+1],nz=normals[i+2];
   normals[i+1]=ny*cosine+nz*sine;
   normals[i+2]=-ny*sine+nz*cosine;
  }
  const result=new BufferGeometry();
  result.setAttribute('position',new Float32BufferAttribute(positions,3));
  result.setAttribute('normal',new Float32BufferAttribute(normals,3));
  result.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
  result.setIndex(indices);
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
 }
 return [geometry(fixed,-1),geometry(cushion,1)] as const;
}
