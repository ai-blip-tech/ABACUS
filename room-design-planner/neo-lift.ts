import {Box3,Mesh,type Group} from 'three';

export const neoLiftMinMm=520;
export const neoLiftMaxMm=775;
const outerTubeMeters=.42;

export function prepareNeoLift(model:Group){
 // In the factory model, the sleeve is Object001 and the shaft includes the mounting plate.
 const sleeve=model.getObjectByName('Object001');
 const shaft=model.getObjectByName('Obj_000004');
 if(!(sleeve instanceof Mesh)||!(shaft instanceof Mesh))return;

 const tabletop:Mesh[]=[];
 const tabletopBounds=new Box3();
 const footBounds=new Box3();
 model.traverse(part=>{
  if(!(part instanceof Mesh))return;
  const role=part.userData.tableSurface;
  if(role==='support')footBounds.expandByObject(part,true);
  if(role==='top'||role==='glassBacking'){
   tabletop.push(part);
   tabletopBounds.expandByObject(part,true);
  }
 });
 if(footBounds.isEmpty()||tabletopBounds.isEmpty())return;

 sleeve.geometry.computeBoundingBox();
 const {min,max}=sleeve.geometry.boundingBox!;
 const scale=outerTubeMeters/(max.y-min.y);
 const sleeveY=footBounds.max.y-min.y*scale;
 const moving=[shaft,...tabletop].map(part=>({part,y:part.position.y}));
 return {
  tabletopThicknessMm:Math.round((tabletopBounds.max.y-tabletopBounds.min.y)*1000),
  moveTo(undersideHeightMm:number){
   sleeve.scale.y=scale;
   sleeve.position.y=sleeveY;
   // The shaft keeps its physical length and slides inside the fixed sleeve.
   const offset=undersideHeightMm/1000-tabletopBounds.min.y;
   for(const {part,y} of moving)part.position.y=y+offset;
  },
 };
}
