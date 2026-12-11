import {Box3,Mesh,type Group} from 'three';

const liftRanges={
 neo:{minMm:520,maxMm:775,measureTo:'underside'},
 // Novis Sonorous table price list, p. 12, BL (Bistro Lift).
 'bistro-lift':{minMm:700,maxMm:1140,measureTo:'top'},
} as const;
export type LiftTableModel=keyof typeof liftRanges;

export function isLiftTable(model:string):model is LiftTableModel{
 return Object.hasOwn(liftRanges,model);
}

function neoSupport(model:Group,footBounds:Box3,originalUnderside:number){
 // Object001 is the factory sleeve. Obj_000004 includes the shaft and mounting plate.
 const sleeve=model.getObjectByName('Object001');
 const shaft=model.getObjectByName('Obj_000004');
 if(!(sleeve instanceof Mesh)||!(shaft instanceof Mesh))return;
 sleeve.geometry.computeBoundingBox();
 const {min,max}=sleeve.geometry.boundingBox!;
 const scale=.42/(max.y-min.y);
 const sleeveY=footBounds.max.y-min.y*scale;
 const shaftY=shaft.position.y;
 return (underside:number)=>{
  sleeve.scale.y=scale;
  sleeve.position.y=sleeveY;
  shaft.position.y=shaftY+underside-originalUnderside;
 };
}

function bistroSupport(model:Group,footBounds:Box3){
 const sleeve=model.getObjectByName('Fixed_support_1');
 if(!(sleeve instanceof Mesh)||!sleeve.parent)return;
 const support=sleeve.parent;
 const shaft=sleeve.clone();
 shaft.name='Bistro Lift shaft';
 sleeve.geometry.computeBoundingBox();
 const {min,max}=sleeve.geometry.boundingBox!;
 // The supplier mesh is one cylinder. Reuse it for two concentric sections with overlap at full extension.
 const sectionLength=.60;
 const scale=sectionLength/(max.y-min.y);
 const widthRatio=.83;
 shaft.scale.set(widthRatio,scale,widthRatio);
 shaft.position.x+=(min.x+max.x)/2*(1-widthRatio);
 shaft.position.z+=(min.z+max.z)/2*(1-widthRatio);
 shaft.userData.tableSurface='support';
 return (underside:number)=>{
  if(!shaft.parent){
   model.traverse(part=>{
    if(part.userData.tableSurface==='fixedBlack')part.userData.tableSurface='support';
   });
   support.add(shaft);
   sleeve.scale.y=scale;
   sleeve.position.y=footBounds.max.y-min.y*scale;
  }
  shaft.position.y=underside-max.y*scale;
 };
}

export function prepareTableLift(modelId:LiftTableModel,model:Group){
 const tabletopBounds=new Box3();
 const footBounds=new Box3();
 const tabletop:{part:Mesh;y:number}[]=[];
 model.traverse(part=>{
  if(!(part instanceof Mesh))return;
  const role=part.userData.tableSurface;
  if(role==='support')footBounds.expandByObject(part,true);
  if(role==='top'||role==='glassBacking'){
   tabletop.push({part,y:part.position.y});
   tabletopBounds.expandByObject(part,true);
  }
 });
 if(footBounds.isEmpty()||tabletopBounds.isEmpty())return;
 const range=liftRanges[modelId];
 const thicknessMm=Math.round((tabletopBounds.max.y-tabletopBounds.min.y)*1000);
 const moveSupport=modelId==='neo'?neoSupport(model,footBounds,tabletopBounds.min.y):bistroSupport(model,footBounds);
 if(!moveSupport)return;
 const totalHeightMm=(heightMm:number)=>range.measureTo==='underside'?heightMm+thicknessMm:heightMm;
 return {
  ...range,
  totalHeightMm,
  moveTo(heightMm:number){
   const underside=(totalHeightMm(heightMm)-thicknessMm)/1000;
   moveSupport(underside);
   const offset=underside-tabletopBounds.min.y;
   for(const {part,y} of tabletop)part.position.y=y+offset;
  },
 };
}
