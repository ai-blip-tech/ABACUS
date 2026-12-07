import {Group,MathUtils,Mesh,type Material} from 'three';
import {splitCaliaUpholsteryAtFold} from './calia-upholstery-fold';

export function prepareParideHinge(group:Group,cloth:Mesh[],back:number){
 const material=cloth[0].material as Material;
 const [lowerGeometry,upperGeometry]=splitCaliaUpholsteryAtFold(cloth,.752,back,.88);
 const lower=new Mesh(lowerGeometry,material);
 const upper=new Mesh(upperGeometry,material);
 for(const mesh of [lower,upper]){
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.baseMaterialSlots=[false];
 }
 for(const mesh of cloth){
  mesh.removeFromParent();
  mesh.geometry.dispose();
 }

 const pivot=new Group();
 const hingeHeight=.693,hingeDepth=back+.061;
 upper.position.set(0,-hingeHeight,-hingeDepth);
 pivot.add(upper);
 group.add(lower,pivot);
 const openAngle=MathUtils.degToRad(-142);
 const backingTravel=.037;
 function move(progress:number){
  pivot.position.set(0,hingeHeight,hingeDepth-backingTravel*progress);
  pivot.rotation.x=openAngle*progress;
 }
 move(0);
 return {meshes:[lower,upper],move};
}
