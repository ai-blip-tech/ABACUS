import {BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,MathUtils,Mesh,Vector3,type Material} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bindSeatStitches,closeSeatMiddle,finishTaylorUpholstery,taylorCushionPart,taylorMeshParts,taylorSeatSides,updateSeatStitches,type TaylorSeatSide} from './calia-taylor-sliding-seat-mesh';

const partNames=['seat','back','footrest'] as const;
type ReclinerPart=typeof partNames[number];
type PartBounds=ReturnType<ReturnType<typeof taylorMeshParts>>;
type SeatSlice={axis:0|2;plane:number;sign:number};
type PartSurface={
 positions:number[];normals:number[];triangles:number[];vertices:Map<string,number>;
 shell:number[];stitches:Set<number>;
};

function emptySurface():PartSurface{
 return {positions:[],normals:[],triangles:[],vertices:new Map(),shell:[],stitches:new Set()};
}

function reclinerPart(bounds:PartBounds):ReclinerPart|undefined{
 const {left,right,bottom,top,back,front}=bounds;
 if(taylorCushionPart(bounds))return 'seat';
 if(bottom>.26&&top<.94&&back<-.27&&front<-.05&&right-left>.70)return 'back';
 if(bottom>.69&&left>-.025&&right<.025&&back>-.421&&front<-.16)return 'back';
 if(bottom>.79&&top<.94&&back>-.432&&front<-.33)return 'back';
 if(bottom>.046&&top>=.215&&top<.25&&back>.30&&front>.40)return 'footrest';
 if(bottom>.208&&top<.234&&back>.33&&front>.426)return 'footrest';
 if(bottom>.23&&top<.25&&back>.09&&front>.42&&right-left>.60)return 'footrest';
}

// The X80 moves the first seat of the straight end module. The corner
// return and the seat next to it are separate, fixed pieces of the 3DS.
function cornerReclinerPart(bounds:PartBounds):ReclinerPart|undefined{
 const {left,right,bottom,top,back,front}=bounds;
 if(right>-.374||left< -1.215)return;
 if(bottom>.225&&top>.39&&top<.47&&back<-.82&&front>-.235)return 'seat';
 if(bottom>.26&&back> -1.095&&back<-.715&&front<-.70)return 'back';
 if(bottom>.045&&top>.215&&top<.25&&front>-.235)return 'footrest';
 if(bottom>.214&&top<.25&&back>-.38&&front>-.30)return 'footrest';
}

function addSideFace(surface:PartSurface,source:BufferGeometry,face:number[],slice:SeatSlice|null,isStitch:boolean){
 const position=source.getAttribute('position'),normal=source.getAttribute('normal');
 const polygon:number[]=[];
 const getOffset=(vertex:number)=>slice
  ?(position.getComponent(vertex,slice.axis)-slice.plane)*slice.sign:1;
 function add(a:number,b=a){
  const key=`${Math.min(a,b)}:${Math.max(a,b)}`;
  const saved=surface.vertices.get(key);
  if(saved!==undefined)return saved;
  const vertex=surface.positions.length/3;
  surface.vertices.set(key,vertex);
  const from=getOffset(a);
  const blend=a===b?0:from/(from-getOffset(b));
  for(let axis=0;axis<3;axis++){
   surface.positions.push(a!==b&&axis===slice?.axis?slice.plane:
    MathUtils.lerp(position.getComponent(a,axis),position.getComponent(b,axis),blend));
  }
  surface.normals.push(MathUtils.lerp(normal.getX(a),normal.getX(b),blend),
   MathUtils.lerp(normal.getY(a),normal.getY(b),blend),MathUtils.lerp(normal.getZ(a),normal.getZ(b),blend));
  return vertex;
 }
 for(let i=0;i<3;i++){
  const a=face[i],b=face[(i+1)%3];
  const x=getOffset(a),nextX=getOffset(b);
  if(x>=0)polygon.push(add(a));
  if(x*nextX<0)polygon.push(add(a,b));
 }
 if(isStitch)polygon.forEach(vertex=>surface.stitches.add(vertex));
 for(let i=1;i+1<polygon.length;i++){
  const triangle=[polygon[0],polygon[i],polygon[i+1]];
  surface.triangles.push(...triangle);
  if(!isStitch)surface.shell.push(...triangle);
 }
}

function upholsteredSurface(surface:PartSurface,material:Material,side?:TaylorSeatSide,slice?:SeatSlice){
 const {positions,normals,triangles}=surface;
 if(!triangles.length)throw Error('Taylor recliner upholstery surface missing');
 if(slice)closeSeatMiddle(positions,normals,triangles,slice.sign,slice.axis,slice.plane);
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
 geometry.normalizeNormals();
 geometry.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
 updateSeatStitches(geometry,bindSeatStitches(positions,surface.shell,surface.stitches));
 finishTaylorUpholstery(geometry,triangles);
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 const mesh=new Mesh(geometry,material);
 mesh.userData={baseMaterialSlots:[false],caliaSeatSide:side};
 mesh.castShadow=true;
 mesh.receiveShadow=true;
 return mesh;
}

function moveAboutPivot(group:Group,pivot:Vector3,angle:number,scaleY:number,up:number,forward:number){
 group.rotation.x=angle;
 group.scale.y=scaleY;
 group.position.copy(pivot).multiply(group.scale).applyQuaternion(group.quaternion).negate().add(pivot);
 group.position.y+=up;
 group.position.z+=forward;
}

const forwardAxis=new Vector3(0,0,1);

export function prepareTaylorRecliningSeats(model:Group,openDepth:number){
 const corner=model.userData.variant==='corner';
 const depthOffset=corner?(97-model.userData.depth)/200:0;
 const cornerFootSlice:SeatSlice={axis:2,plane:depthOffset+.335,sign:1};
 const fixedFootSlice:SeatSlice={...cornerFootSlice,sign:-1};
 const fixedFoot=corner?emptySurface():undefined;
 const body=model.children.filter((node):node is Mesh<BufferGeometry,Material|Material[]>=>
  node instanceof Mesh&&(!corner||node.name==='FTE30_0'||node.name==='FTE30_1'));
 const upholstery=body.find(node=>node.name===(corner?'FTE30_1':'FTE20_1'));
 if(!upholstery||Array.isArray(upholstery.material))throw Error('Taylor recliner model unavailable');
 const material=upholstery.material;
 const surfaces:Record<TaylorSeatSide,Record<ReclinerPart,PartSurface>>={
  left:{seat:emptySurface(),back:emptySurface(),footrest:emptySurface()},
  right:{seat:emptySurface(),back:emptySurface(),footrest:emptySurface()},
 };
 for(const mesh of body){
  const geometry=mesh.geometry,index=geometry.getIndex()!;
  const meshPart=taylorMeshParts(geometry);
  for(const side of taylorSeatSides)for(const part of partNames)surfaces[side][part].vertices.clear();
  fixedFoot?.vertices.clear();
  const grouped=geometry.groups.length>0;
  const groups=grouped?geometry.groups.slice():[{start:0,count:index.count,materialIndex:0}];
  const fixed:number[]=[];
  geometry.clearGroups();
  for(const {start,count,materialIndex=0} of groups){
   const first=fixed.length;
   for(let i=start;i<start+count;i+=3){
    const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const bounds=meshPart(face[0]);
    const part=mesh.userData.baseMaterialSlots[materialIndex]?undefined:
     (corner?cornerReclinerPart(bounds):reclinerPart(bounds));
    if(!part)fixed.push(...face);
    else {
     const stitch=(part==='seat'&&bounds.bottom>.36)
      ||(part==='back'&&bounds.right-bounds.left<.05)
      ||(part==='footrest'&&(bounds.right-bounds.left<.035||bounds.bottom>.208));
     if(fixedFoot){
      addSideFace(surfaces.left[part],geometry,face,part==='footrest'?cornerFootSlice:null,stitch);
      if(part==='footrest')addSideFace(fixedFoot,geometry,face,fixedFootSlice,false);
     }else{
      addSideFace(surfaces.left[part],geometry,face,{axis:0,plane:0,sign:-1},stitch);
      addSideFace(surfaces.right[part],geometry,face,{axis:0,plane:0,sign:1},stitch);
     }
    }
   }
   if(grouped&&fixed.length>first)geometry.addGroup(first,fixed.length-first,materialIndex);
  }
  geometry.setIndex(fixed);
 }

 if(fixedFoot)model.add(upholsteredSurface(fixedFoot,material,undefined,fixedFootSlice));
 const occupiedSides=corner?taylorSeatSides.slice(0,1):taylorSeatSides;
 return occupiedSides.map(modelSide=>{
  const side=corner&&model.userData.mirrored?'right':modelSide;
  const backPivot=new Vector3(0,.37,-.14+depthOffset),seatPivot=new Vector3(0,.39,-.12+depthOffset);
  const footPivot=new Vector3(0,corner?.229:.242,.397+depthOffset);
  const frame={
   seat:new Group(),back:new Group(),footrest:new Group(),
  };
  const meshes=partNames.map(part=>{
   const slice=corner?(part==='footrest'?cornerFootSlice:undefined):{axis:0 as const,plane:0,sign:modelSide==='left'?-1:1};
   const mesh=upholsteredSurface(surfaces[modelSide][part],material,side,slice);
   mesh.name=`Taylor recliner ${side} ${part}`;
   frame[part].add(mesh);
   model.add(frame[part]);
   return mesh;
  });
  const footBounds=meshes[2].geometry.boundingBox!;
  const footrestWidth=footBounds.max.x-footBounds.min.x;
  const footrestCenter=(footBounds.min.x+footBounds.max.x)/2;
  const innerDepth=.234;
  const innerPad=new Mesh(new RoundedBoxGeometry(footrestWidth-.014,.078,innerDepth,3,.023),material);
  innerPad.name=`Taylor recliner ${side} inner footrest`;
  innerPad.userData={baseMaterialSlots:[false],caliaSeatSide:side};
  innerPad.castShadow=true;
  innerPad.receiveShadow=true;
  innerPad.visible=false;
  innerPad.position.set(footrestCenter,.17,.366+depthOffset);
  innerPad.scale.z=0;
  innerPad.raycast=function(raycaster,intersections){
   if(this.visible)Mesh.prototype.raycast.call(this,raycaster,intersections);
  };
  model.add(innerPad);
  meshes.push(innerPad);
  const lining=new Mesh(new BoxGeometry(footrestWidth-.018,.19,.032),material);
  lining.userData={baseMaterialSlots:[true]};
  lining.position.set(footrestCenter,.16,.272+depthOffset);
  model.add(lining);
  const links=[.22,.78].map(offset=>{
   const geometry=new BoxGeometry(.023,.018,1);
   const link=new Mesh(geometry,material);
   link.userData={baseMaterialSlots:[true]};
   link.visible=false;
   model.add(link);
   const x=MathUtils.lerp(footBounds.min.x,footBounds.max.x,offset);
   const start=new Vector3(x,.165,.30+depthOffset);
   link.position.copy(start);
   link.scale.z=0;
   return {link,start,end:new Vector3(x,.255,.82+depthOffset)};
  });
  const openHingeZ=.760+depthOffset;
  const openTipZ=openDepth-.485+depthOffset;
  const extendedLength=(openTipZ-openHingeZ)/(footPivot.y-footBounds.min.y);
  const axis=new Vector3();
  return {
   side,meshes,
   move(progress:number){
    const back=MathUtils.smoothstep(progress,.08,1);
    const raise=MathUtils.smoothstep(progress,0,.83);
    moveAboutPivot(frame.back,backPivot,-.27*back,1,-.023*back,.15*back);
    moveAboutPivot(frame.seat,seatPivot,-.055*back,1,.030*back,.067*back);
    const lift=(corner?.107:.091)*raise,reach=(openHingeZ-footPivot.z)*progress;
    moveAboutPivot(frame.footrest,footPivot,-Math.PI/2*raise,MathUtils.lerp(1,extendedLength,progress),lift,reach);
    // The inner upholstered leaf spans the seat front and the hinge of the
    // outer leaf. A small setback at the hinge keeps the two padded edges clear.
    innerPad.visible=progress>.10;
    if(innerPad.visible){
     const rearY=MathUtils.lerp(.132,corner?.371:.362,raise),rearZ=MathUtils.lerp(.352,.514,back)+depthOffset;
     const frontY=footPivot.y+lift+.009*progress,frontZ=footPivot.z+reach-(corner?.026:.012);
     innerPad.position.set(footrestCenter,(rearY+frontY)/2,(rearZ+frontZ)/2);
     innerPad.rotation.x=Math.atan2(rearY-frontY,frontZ-rearZ);
     innerPad.scale.z=Math.hypot(frontY-rearY,frontZ-rearZ)/innerDepth;
    }else{
     innerPad.position.set(footrestCenter,.17,.366+depthOffset);
     innerPad.rotation.x=0;
     innerPad.scale.z=0;
    }
    for(const {link,start,end} of links){
     const extension=MathUtils.smoothstep(progress,.10,.95);
     axis.copy(end).sub(start).multiplyScalar(extension);
     link.visible=extension>0;
     link.position.copy(start).addScaledVector(axis,.5);
     link.scale.z=axis.length();
     if(link.visible)link.quaternion.setFromUnitVectors(forwardAxis,axis.normalize());
     else link.quaternion.identity();
    }
   },
  };
 });
}
