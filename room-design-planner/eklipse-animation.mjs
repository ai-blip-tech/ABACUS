import {Box3,Matrix4,Quaternion,Vector3} from 'three';

const hingeAngle=1.5;
const hingePivots=[new Vector3(0,304,10),new Vector3(0,304,252)];
const xAxis=new Vector3(1,0,0);
const identity=new Quaternion();
export const eklipseTimes=Array.from({length:25},(_,i)=>i/24);

function floorOrigin(parts){
 const floor=new Box3();
 const minY=Math.min(...parts.map(part=>part.geometry.boundingBox.min.y));
 for(const {geometry} of parts){
  if(geometry.boundingBox.min.y<minY+1)floor.union(geometry.boundingBox);
 }
 const origin=floor.getCenter(new Vector3());
 origin.y=minY;
 return origin;
}

function landmarks(position){
 const first=new Vector3().fromBufferAttribute(position,0);
 const vertex=new Vector3();
 let farthest=0,span=0;
 for(let i=1;i<position.count;i++){
  const distance=vertex.fromBufferAttribute(position,i).distanceToSquared(first);
  if(distance>span){span=distance;farthest=i;}
 }
 const axis=new Vector3().fromBufferAttribute(position,farthest).sub(first).normalize();
 let third=0,area=0;
 for(let i=1;i<position.count;i++){
  const distance=vertex.fromBufferAttribute(position,i).sub(first).cross(axis).lengthSq();
  if(distance>area){area=distance;third=i;}
 }
 return [0,farthest,third];
}

function basis(origin,first,second){
 const x=first.clone().sub(origin).normalize();
 const z=x.clone().cross(second.clone().sub(origin)).normalize();
 return new Matrix4().makeBasis(x,z.clone().cross(x),z);
}

function rigidMatch(a,b){
 const vertices=(part)=>a.landmarks.map(i=>new Vector3().fromBufferAttribute(part.position,i).sub(part.origin));
 const [a0,a1,a2]=vertices(a);
 const [b0,b1,b2]=vertices(b);
 const matrix=basis(b0,b1,b2).multiply(basis(a0,a1,a2).transpose());
 const offset=b0.clone().sub(a0.clone().applyMatrix4(matrix));
 const q=new Quaternion().setFromRotationMatrix(matrix).normalize();
 const left=new Vector3(),right=new Vector3();
 let error=0;
 const step=Math.max(1,Math.floor(a.position.count/50));
 for(let i=0;i<a.position.count;i+=step){
  left.fromBufferAttribute(a.position,i).sub(a.origin).applyMatrix4(matrix).add(offset);
  right.fromBufferAttribute(b.position,i).sub(b.origin);
  error+=left.distanceToSquared(right);
 }
 return {q,offset,error:Math.sqrt(error/Math.ceil(a.position.count/step))};
}

// Recover the curved translation of the level tabletop from the two supplier poses.
function topTravelAt(travel,t){
 const c=Math.cos(hingeAngle)-1,s=Math.sin(hingeAngle);
 const y=(c*travel.y+s*travel.z)/(c*c+s*s);
 const z=(-s*travel.y+c*travel.z)/(c*c+s*s);
 const arm=new Vector3(0,y,z);
 return arm.clone().applyAxisAngle(xAxis,hingeAngle*t).sub(arm);
}

export function pairEklipsePoses(closed,opened){
 function prepare(parts){
  const origin=floorOrigin(parts);
  return parts.map(part=>{
   const position=part.geometry.getAttribute('position');
   const centre=part.geometry.boundingBox.getCenter(new Vector3()).sub(origin);
   const role=part.name.startsWith('Shape')?'connector':part.name.startsWith('Object')?'top':'support';
   return {part,origin,position,centre,role,landmarks:landmarks(position)};
  });
 }
 const from=prepare(closed),to=prepare(opened);
 if(from.length!==to.length)throw Error('Состав деталей Eklipse отличается между положениями.');
 const top=from.find(part=>part.role==='top'),openTop=to.find(part=>part.role==='top');
 if(!top||!openTop)throw Error('Не найдена столешница Eklipse.');
 const travel=openTop.centre.clone().sub(top.centre);
 const candidates=[];
 for(const a of from)for(const b of to){
  if(a.role!==b.role||a.position.count!==b.position.count||Math.abs(a.centre.x-b.centre.x)>.5)continue;
  const {q,offset,error}=rigidMatch(a,b);
  if(error>.1)continue;
  // These parts share either the fixed base, the tabletop, or one of the two parallel hinges.
  const delta=b.centre.clone().sub(a.centre);
  const hinge=hingePivots.map(pivot=>({pivot,error:pivot.clone().applyQuaternion(q).add(offset).distanceTo(pivot)}))
   .sort((first,second)=>first.error-second.error)[0];
  const hingeError=hinge.error+Math.abs(q.x-Math.sin(hingeAngle/2))*250;
  const travelError=delta.distanceTo(travel);
  const score=Math.min(delta.length(),travelError,hingeError,30+delta.length()*.15);
  candidates.push({a,b,q,offset,delta,hinge:hingeError<5?hinge.pivot:undefined,travelError,score,error});
 }
 const matches=new Map(),used=new Set();
 for(const match of candidates.sort((a,b)=>a.score-b.score||a.error-b.error)){
  if(matches.has(match.a)||used.has(match.b))continue;
  matches.set(match.a,match);
  used.add(match.b);
 }
 if(matches.size!==from.length)throw Error('Не удалось сопоставить детали Eklipse между положениями.');
 // The welded U-frames and their outer side panels share the selected metal finish.
 const frames=from.filter(({role,part,origin})=>{
  const {min,max}=part.geometry.boundingBox;
  return role==='support'&&min.y<origin.y+15&&max.y-min.y>350&&max.z-min.z>600;
 });
 if(frames.length!==2||frames[0].centre.x*frames[1].centre.x>=0){
  throw Error('Не найдены обе боковые рамы Eklipse.');
 }
 const sidePanels=from.filter(({role,part,centre,origin})=>{
  const {min,max}=part.geometry.boundingBox;
  const x=centre.x+origin.x;
  return role==='support'&&max.x-min.x<4&&max.y-min.y>100&&max.z-min.z>550&&frames.some(frame=>{
   const {min,max}=frame.part.geometry.boundingBox;
   return x>min.x&&x<max.x;
  });
 });
 if(sidePanels.length!==2||sidePanels[0].centre.x*sidePanels[1].centre.x>=0){
  throw Error('Не найдены обе наружные боковины Eklipse.');
 }
 const paintedParts=new Set([...frames,...sidePanels]);
 return from.map((part,index)=>{
  const {q,offset,delta,hinge,travelError}=matches.get(part);
  const motion=delta.length()<.5?undefined:eklipseTimes.map(t=>{
   if(travelError<4){
    return {rotation:identity,translation:topTravelAt(travel,t).addScaledVector(delta.clone().sub(travel),t)};
   }
   const rotation=identity.clone().slerp(q,t);
   if(!hinge)return {rotation,translation:delta.clone().multiplyScalar(t)};
   const correction=hinge.clone().applyQuaternion(q).add(offset).sub(hinge);
   const translation=part.centre.clone().sub(hinge).applyQuaternion(rotation).add(hinge)
    .sub(part.centre).addScaledVector(correction,t);
   return {rotation,translation};
  });
  const role=part.role==='top'?'top':paintedParts.has(part)?'support':'fixedBlack';
  return {...part.part,name:'Eklipse_'+index,role,motion};
 });
}
