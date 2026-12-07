import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,ShapeUtils,Triangle,Vector2,Vector3,type Group,type Material} from 'three';

export const taylorSeatSides=['left','right'] as const;
export type TaylorSeatSide=typeof taylorSeatSides[number];

type SeatStitch={
 vertex:number;
 surface:[number,number,number];
 weights:Vector3;
 offset:number;
};

type TaylorSlidingSeat={
 mesh:Mesh<BufferGeometry,Material>;
 originalPositions:Float32Array;
 originalNormals:Float32Array;
 stitches:SeatStitch[];
 distance:number;
};

export function taylorMeshParts(geometry:BufferGeometry){
 const position=geometry.getAttribute('position');
 const index=geometry.getIndex()!;
 const parents=Array.from({length:position.count},(_,vertex)=>vertex);
 function find(vertex:number){
  while(parents[vertex]!==vertex){
   parents[vertex]=parents[parents[vertex]];
   vertex=parents[vertex];
  }
  return vertex;
 }
 for(let face=0;face<index.count;face+=3){
  const root=find(index.getX(face));
  parents[find(index.getX(face+1))]=root;
  parents[find(index.getX(face+2))]=root;
 }
 const parts=new Map<number,{left:number;right:number;bottom:number;top:number;back:number;front:number}>();
 for(let vertex=0;vertex<position.count;vertex++){
  const root=find(vertex);
  const part=parts.get(root)??{left:Infinity,right:-Infinity,bottom:Infinity,top:-Infinity,back:Infinity,front:-Infinity};
  const x=position.getX(vertex),y=position.getY(vertex),z=position.getZ(vertex);
  part.left=Math.min(part.left,x);
  part.right=Math.max(part.right,x);
  part.bottom=Math.min(part.bottom,y);
  part.top=Math.max(part.top,y);
  part.back=Math.min(part.back,z);
  part.front=Math.max(part.front,z);
  parts.set(root,part);
 }
 return (vertex:number)=>parts.get(find(vertex))!;
}

export function taylorCushionPart(part:ReturnType<ReturnType<typeof taylorMeshParts>>){
 if(part.bottom>.20&&part.top>.39&&part.top<.47&&part.back<-.17&&part.back>-.21&&part.front>.42){
  return part.top>.42?'shell':'stitch';
 }
}

// In the fixed factory mesh the seat underside rises directly behind its
// front lip. The Motion cushion needs upholstery down to the same level
// across the whole exposed extension, as well as its deeper front edge.
function shapeMotionCushion(points:number[],normals:number[]){
 const seamHeight=.382;
 const frontThickness=.29;
 const midsectionBottom=.177;
 for(let offset=0;offset<points.length;offset+=3){
  const belowSeam=points[offset+1]-seamHeight;
  if(belowSeam>=0)continue;
  const z=points[offset+2];
  const front=MathUtils.clamp((z-.025)/.315,0,1);
  const frontScale=1+frontThickness*front*front*(3-2*front);
  const frontSlope=frontThickness*6*front*(1-front)/.315;
  const y=seamHeight+belowSeam*frontScale;
  const rise=MathUtils.clamp((z+.12)/.22,0,1);
  const roll=MathUtils.clamp((.445-z)/.069,0,1);
  const shoulder=MathUtils.clamp((y-.320)/(seamHeight-.320),0,1);
  const fadeIn=rise*rise*(3-2*rise);
  const fadeOut=roll*roll*(3-2*roll);
  const lowerWall=1-shoulder*shoulder*(3-2*shoulder);
  const fill=.94*fadeIn*fadeOut;
  const dz=.94*(6*rise*(1-rise)/.22*fadeOut-fadeIn*6*roll*(1-roll)/.069);
  const dy=-6*shoulder*(1-shoulder)/(seamHeight-.320);
  points[offset+1]=y+(midsectionBottom-y)*fill*lowerWall;
  // Apply the inverse transpose of both profile transforms to the normals.
  const nx=normals[offset];
  const originalNy=normals[offset+1]/frontScale;
  const ny=originalNy/(1-fill*lowerWall+(midsectionBottom-y)*fill*dy);
  const nz=normals[offset+2]-originalNy*belowSeam*frontSlope-ny*(midsectionBottom-y)*dz*lowerWall;
  const length=Math.hypot(nx,ny,nz)||1;
  normals[offset]=nx/length;
  normals[offset+1]=ny/length;
  normals[offset+2]=nz/length;
 }
}

// The split through the factory mesh exposes its hollow interior. Close each
// cut along the original outline so the inner cheek takes the same upholstery
// and follows the moving cushion, including its thickened lower profile.
export function closeSeatMiddle(
 points:number[],normals:number[],triangles:number[],sideSign:number,axis:0|2=0,plane=0,
){
 const u=axis===0?1:0,v=axis===0?2:1;
 const planeVertices=new Map<number,number>();
 const coordinates:Vector2[]=[];
 const coincident=new Map<string,number>();
 for(let i=0;i<points.length;i+=3){
  if(points[i+axis]!==plane)continue;
  const y=points[i+u],z=points[i+v];
  const key=`${Math.round(y*100000)}:${Math.round(z*100000)}`;
  if(!coincident.has(key)){
   coincident.set(key,coordinates.length);
   coordinates.push(new Vector2(y,z));
  }
  planeVertices.set(i/3,coincident.get(key)!);
 }
 const edges=new Map<string,{a:number;b:number;count:number}>();
 for(let i=0;i<triangles.length;i+=3){
  for(let corner=0;corner<3;corner++){
   const a=planeVertices.get(triangles[i+corner]),b=planeVertices.get(triangles[i+(corner+1)%3]);
   if(a===undefined||b===undefined||a===b)continue;
   const key=`${Math.min(a,b)}:${Math.max(a,b)}`;
   const existing=edges.get(key);
   if(existing)existing.count++;
   else edges.set(key,{a,b,count:1});
  }
 }
 const neighbours=new Map<number,number[]>();
 const connect=(from:number,to:number)=>{
  const exits=neighbours.get(from)??[];
  exits.push(to);
  neighbours.set(from,exits);
 };
 for(const {a,b,count} of edges.values()){
  if(count!==1)continue;
  connect(a,b);
  connect(b,a);
 }

 const visited=new Set<number>();
 const inset=plane+sideSign*.0002;
 for(const root of neighbours.keys()){
  if(visited.has(root))continue;
  const loop:number[]=[];
  let current:number|undefined=root,previous:number|undefined;
  while(current!==undefined&&!visited.has(current)){
   visited.add(current);
   loop.push(current);
   const next=neighbours.get(current);
   if(next?.length!==2)break;
   const continued=next.find(vertex=>vertex!==previous);
   previous=current;
   current=continued;
  }
  if(current!==root||loop.length<3)continue;
  const outline=loop.map(vertex=>coordinates[vertex]);
  const faces=ShapeUtils.triangulateShape(outline,[]);
  const first=points.length/3;
  for(const {x:y,y:z} of outline){
   if(axis===0){
    points.push(inset,y,z);
    normals.push(-sideSign,0,0);
   }else{
    points.push(y,z,inset);
    normals.push(0,0,-sideSign);
   }
  }
  for(const [a,b,c] of faces){
   const ab=outline[b].clone().sub(outline[a]),ac=outline[c].clone().sub(outline[a]);
   const outward=ab.cross(ac)*-sideSign>0;
   triangles.push(first+a,first+(outward?b:c),first+(outward?c:b));
  }
 }
 // Keep the two cloth faces a fraction of a millimetre apart when closed.
 for(const vertex of planeVertices.keys())points[vertex*3+axis]=inset;
}

// The thread and cushion have different triangulation in the supplied model.
// Bind the thread to the upholstery so their deformation cannot drift apart.
export function bindSeatStitches(points:number[],shell:number[],stitchVertices:Set<number>){
 const closest=new Vector3(),anchor=new Vector3(),surfaceNormal=new Vector3();
 const faces=[];
 for(let i=0;i<shell.length;i+=3){
  const surface:[number,number,number]=[shell[i],shell[i+1],shell[i+2]];
  const [a,b,c]=surface.map(vertex=>new Vector3().fromArray(points,vertex*3));
  const triangle=new Triangle(a,b,c);
  if(triangle.getArea()>1e-10)faces.push({triangle,surface});
 }
 const stitches:SeatStitch[]=[];
 for(const vertex of stitchVertices){
  anchor.fromArray(points,vertex*3);
  let distance=Infinity;
  let binding:SeatStitch|undefined;
  for(const {triangle,surface} of faces){
   triangle.closestPointToPoint(anchor,closest);
   const squared=closest.distanceToSquared(anchor);
   if(squared>=distance)continue;
   distance=squared;
   const weights=triangle.getBarycoord(closest,new Vector3());
   if(!weights)continue;
   const offset=triangle.getNormal(surfaceNormal).dot(anchor)-surfaceNormal.dot(closest);
   binding={vertex,surface,weights,offset:MathUtils.clamp(offset,-.0004,.00045)};
  }
  if(binding)stitches.push(binding);
 }
 return stitches;
}

export function updateSeatStitches(geometry:BufferGeometry,stitches:SeatStitch[]){
 const positions=geometry.getAttribute('position'),normals=geometry.getAttribute('normal');
 const point=new Vector3(),normal=new Vector3(),value=new Vector3();
 for(const {vertex,surface,weights,offset} of stitches){
  point.set(0,0,0);
  normal.set(0,0,0);
  surface.forEach((index,i)=>{
   point.addScaledVector(value.fromBufferAttribute(positions,index),weights.getComponent(i));
   normal.addScaledVector(value.fromBufferAttribute(normals,index),weights.getComponent(i));
  });
  normal.normalize();
  point.addScaledVector(normal,offset);
  positions.setXYZ(vertex,point.x,point.y,point.z);
  normals.setXYZ(vertex,normal.x,normal.y,normal.z);
 }
}

export function finishTaylorUpholstery(geometry:BufferGeometry,triangles:number[]){
  // The deeper upholstered profile can turn over small faces at the front
  // seam. Align their winding with the smoothed exterior before rendering.
  const fitted=geometry.getAttribute('position'),fittedNormals=geometry.getAttribute('normal');
  const from=new Vector3(),ab=new Vector3(),ac=new Vector3(),facing=new Vector3(),vertexNormal=new Vector3();
  for(let i=0;i<triangles.length;i+=3){
   const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
   from.fromBufferAttribute(fitted,a);
   ab.fromBufferAttribute(fitted,b).sub(from);
   ac.fromBufferAttribute(fitted,c).sub(from);
   facing.fromBufferAttribute(fittedNormals,a)
    .add(vertexNormal.fromBufferAttribute(fittedNormals,b))
    .add(vertexNormal.fromBufferAttribute(fittedNormals,c));
   if(ab.cross(ac).dot(facing)<0){
    triangles[i+1]=c;
    triangles[i+2]=b;
   }
  }
  geometry.setIndex(triangles);
}

export function prepareTaylorSlidingSeats(model:Group,travel:number){
 const scanned=model.getObjectByName('FTE20_1');
 if(!(scanned instanceof Mesh)||Array.isArray(scanned.material)||!scanned.geometry.index){
  throw Error('Taylor seat mesh unavailable');
 }
 const source=scanned as Mesh<BufferGeometry,Material>;
 const geometry=source.geometry,index=geometry.getIndex()!;
 const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
 const rests:number[]=[];
 const meshPart=taylorMeshParts(geometry);
 const seatGeometry=taylorSeatSides.map((side)=>{
  const sign=side==='left'?-1:1;
  const points:number[]=[],normals:number[]=[],triangles:number[]=[];
  const shell:number[]=[];
  const stitchVertices=new Set<number>();
  const vertices=new Map<number|string,number>();
  const a=new Vector3(),b=new Vector3();
  function add(start:number,end=start){
   const key=start===end?start:`${Math.min(start,end)}:${Math.max(start,end)}`;
   const saved=vertices.get(key);
   if(saved!==undefined)return saved;
   const vertex=points.length/3;
   vertices.set(key,vertex);
   a.fromBufferAttribute(position,start);
   const startX=a.x;
   const fraction=start===end?0:startX/(startX-position.getX(end));
   if(fraction)a.lerp(b.fromBufferAttribute(position,end),fraction).setX(0);
   points.push(a.x,a.y,a.z);
   a.fromBufferAttribute(normal,start);
   if(fraction)a.lerp(b.fromBufferAttribute(normal,end),fraction).normalize();
   normals.push(a.x,a.y,a.z);
   return vertex;
  }
  for(let offset=0;offset<index.count;offset+=3){
   const face=[index.getX(offset),index.getX(offset+1),index.getX(offset+2)];
   const part=taylorCushionPart(meshPart(face[0]));
   if(!part){
    if(side==='left')rests.push(...face);
    continue;
   }
   const polygon:number[]=[];
   for(let edge=0;edge<3;edge++){
    const start=face[edge],end=face[(edge+1)%3];
    const from=position.getX(start)*sign,to=position.getX(end)*sign;
    if(from>=0)polygon.push(add(start));
    if(from*to<0)polygon.push(add(start,end));
   }
   if(part==='stitch')polygon.forEach(vertex=>stitchVertices.add(vertex));
   for(let i=1;i+1<polygon.length;i++){
    const face=[polygon[0],polygon[i],polygon[i+1]];
    triangles.push(...face);
    if(part==='shell')shell.push(...face);
   }
  }
  if(!triangles.length)throw Error('Taylor sliding seat surface missing');
  shapeMotionCushion(points,normals);
  closeSeatMiddle(points,normals,triangles,sign);
  const seat=new BufferGeometry();
  seat.setAttribute('position',new Float32BufferAttribute(points,3));
  seat.setAttribute('normal',new Float32BufferAttribute(normals,3));
  seat.setAttribute('uv',new Float32BufferAttribute(new Float32Array(points.length/3*2),2));
  const stitches=bindSeatStitches(points,shell,stitchVertices);
  updateSeatStitches(seat,stitches);
  finishTaylorUpholstery(seat,triangles);
  seat.computeBoundingSphere();
  seat.boundingSphere!.radius+=travel;
  return {geometry:seat,stitches};
 });
 geometry.setIndex(rests);
 return seatGeometry.map(({geometry,stitches},index):TaylorSlidingSeat=>{
  const mesh=new Mesh(geometry,source.material);
  mesh.name=`Taylor sliding seat ${taylorSeatSides[index]}`;
  mesh.userData={...source.userData,caliaSeatSide:taylorSeatSides[index]};
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  model.add(mesh);
  return {
   mesh,stitches,originalPositions:new Float32Array(geometry.getAttribute('position').array),
   originalNormals:new Float32Array(geometry.getAttribute('normal').array),distance:0,
  };
 });
}

export function moveTaylorSlidingSeat(seat:TaylorSlidingSeat,distance:number){
 const position=seat.mesh.geometry.getAttribute('position');
 const normal=seat.mesh.geometry.getAttribute('normal');
 for(let i=0;i<position.count;i++){
  const offset=i*3;
  const z=seat.originalPositions[offset+2];
  // Keep the upholstery behind the extended cushion continuous. The front
  // translates at full travel while the rear stays tucked under the backrest.
  const t=MathUtils.clamp((z+.175)/.455,0,1);
  position.setZ(i,z+distance*t*t*(3-2*t));
  const nx=seat.originalNormals[offset],ny=seat.originalNormals[offset+1];
  const nz=seat.originalNormals[offset+2]/(1+distance*6*t*(1-t)/.455);
  const length=Math.hypot(nx,ny,nz)||1;
  normal.setXYZ(i,nx/length,ny/length,nz/length);
 }
 updateSeatStitches(seat.mesh.geometry,seat.stitches);
 seat.distance=distance;
 position.needsUpdate=true;
 normal.needsUpdate=true;
}
