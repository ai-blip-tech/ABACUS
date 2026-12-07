import {Box3, Group, Mesh, Vector3, type BufferGeometry} from 'three';

export function prepareCaliaChairSwivel(model:Group){
 const seat=new Group();
 const baseBounds=new Box3();
 const vertex=new Vector3();
 for(const child of [...model.children]){
  if(!(child instanceof Mesh))continue;
  const geometry:BufferGeometry=child.geometry;
  const index=geometry.getIndex()!;
  const groups=geometry.groups.length?geometry.groups:[{start:0,count:index.count,materialIndex:0}];
  const base=groups.filter(group=>child.userData.baseMaterialSlots[group.materialIndex??0]);
  if(!base.length){seat.add(child);continue;}
  const positions=geometry.getAttribute('position');
  for(const {start,count} of base){
   for(let offset=start;offset<start+count;offset++)baseBounds.expandByPoint(vertex.fromBufferAttribute(positions,index.getX(offset)));
  }
  if(base.length===groups.length)continue;
  // Keep the factory base stationary, including when one 3DS mesh carries
  // both base and upholstery material groups.
  const underside=geometry.clone();
  const body:number[]=[],fixed:number[]=[];
  underside.clearGroups();geometry.clearGroups();
  for(const {start,count,materialIndex=0} of groups){
   const stationary=child.userData.baseMaterialSlots[materialIndex];
   const destination=stationary?fixed:body;
   (stationary?underside:geometry).addGroup(destination.length,count,materialIndex);
   for(let offset=start;offset<start+count;offset++)destination.push(index.getX(offset));
  }
  underside.setIndex(fixed);geometry.setIndex(body);
  const baseMesh=new Mesh(underside,child.material);
  baseMesh.userData={...child.userData};
  baseMesh.castShadow=child.castShadow;baseMesh.receiveShadow=child.receiveShadow;
  model.add(baseMesh);seat.add(child);
 }
 const center=baseBounds.getCenter(new Vector3());
 seat.position.set(center.x,0,center.z);
 for(const child of seat.children)child.position.set(-center.x,0,-center.z);
 model.add(seat);
 return seat;
}
