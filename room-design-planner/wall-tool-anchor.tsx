import { createContext, useContext, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Box3, Group, Matrix4, Ray, Vector3 } from 'three';

export const WallForeground = createContext<RefObject<Group|null>|null>(null);
type Point = [number, number, number];
// Local metre bounds of the head, shoulders and legs, with clearance for the button.
const silhouette = [
  new Box3(new Vector3(-.15,1.43,-.16),new Vector3(.15,1.73,.18)),
  new Box3(new Vector3(-.29,.69,-.18),new Vector3(.29,1.47,.19)),
  new Box3(new Vector3(-.21,0,-.36),new Vector3(.21,.72,.36)),
];

export function WallToolAnchor({position, alternatives=[], zIndexRange, children}:{
  position:Point; alternatives?:Point[]; zIndexRange:[number,number]; children:ReactNode;
}){
  const avatar=useContext(WallForeground);
  const anchor=useRef<Group>(null),content=useRef<HTMLDivElement>(null);
  const scratch=useMemo(()=>({ray:new Ray(),inv:new Matrix4(),origin:new Vector3(),target:new Vector3(),hit:new Vector3()}),[]);
  useFrame(({camera,size})=>{
    const group=anchor.current,person=avatar?.current;
    if(!group?.parent||!content.current)return;
    if(!person){group.position.fromArray(position);content.current.style.visibility='';return;}
    person.updateWorldMatrix(true,false);
    group.parent.updateWorldMatrix(true,false);
    scratch.inv.copy(person.matrixWorld).invert();
    scratch.origin.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(scratch.inv);
    for(const candidate of [position,...alternatives]){
      scratch.target.fromArray(candidate).applyMatrix4(group.parent.matrixWorld);
      const projected=scratch.hit.copy(scratch.target).project(camera);
      const offscreen=projected.z < -1 || projected.z > 1 || Math.abs(projected.x)>1-18/size.width || Math.abs(projected.y)>1-18/size.height;
      if(alternatives.length&&offscreen)continue;
      scratch.target.applyMatrix4(scratch.inv);
      const distance=scratch.origin.distanceToSquared(scratch.target);
      scratch.ray.origin.copy(scratch.origin);
      scratch.ray.direction.copy(scratch.target).sub(scratch.origin).normalize();
      const blocked=silhouette.some(box=>scratch.ray.intersectBox(box,scratch.hit)&&scratch.hit.distanceToSquared(scratch.origin)<distance);
      if(blocked)continue;
      group.position.fromArray(candidate);
      content.current.style.visibility='';
      return;
    }
    content.current.style.visibility='hidden';
  },-.1);
  return <group ref={anchor} position={position}><Html center zIndexRange={zIndexRange}><div ref={content}>{children}</div></Html></group>;
}
