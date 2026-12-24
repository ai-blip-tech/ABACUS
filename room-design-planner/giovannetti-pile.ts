import {BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, Mesh, Vector3, type Object3D, type MeshStandardMaterial} from 'three';

const followers = new WeakMap<Object3D, () => void>();
export function updateMovingPile(object: Object3D) {
 object.traverse(node => followers.get(node)?.());
}

// Sample triangles in proportion to area so seams and dense topology don't grow extra pile.
export function attachPile(object: Object3D, surfaces: MeshStandardMaterial[], color: string, lengthMm: number) {
 const meshes: Mesh[] = [];
 object.traverse(node => {
  if (node instanceof Mesh && surfaces.includes(node.material) && node.geometry.attributes.normal) meshes.push(node);
 });
 const material = new LineBasicMaterial({color, vertexColors:true, transparent:true, depthWrite:false});
 const strands: LineSegments[] = [];
 let seed = 3971;
 const rand = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
 const a = new Vector3(), b = new Vector3(), c = new Vector3(), root = new Vector3(), n = new Vector3(), tip = new Vector3();
 const triangles = meshes.map(mesh => {
  const {index, attributes:{position,normal}} = mesh.geometry;
  const vertex = (i:number) => index ? index.getX(i) : i;
  const areas = new Float64Array(Math.floor((index?.count ?? position.count)/3));
  let area = 0;
  for (let j=0; j<areas.length; j++) {
   a.fromBufferAttribute(position,vertex(3*j));
   b.fromBufferAttribute(position,vertex(3*j+1)).sub(a);
   c.fromBufferAttribute(position,vertex(3*j+2)).sub(a);
   areas[j] = area += b.cross(c).length()*.5;
  }
  return {mesh, area, areas, vertex, position, normal};
 });
 const density = Math.min(44000, 155000 / Math.max(.01,triangles.reduce((sum,t)=>sum+t.area,0)));
 for (const {mesh,area,areas,vertex,position,normal} of triangles) {
  const count = Math.round(area*density);
  if (!count) continue;
  const xyz = new Float32Array(count*6), rgba = new Float32Array(count*8);
  const weights=mesh.morphTargetInfluences, morphs=mesh.geometry.morphAttributes.position;
  const anchors=weights?.length && morphs ? new Float32Array(count*3) : undefined;
  let face = 0;
  for (let i=0; i<count; i++) {
   const target = (i+rand())*area/count;
   while (face+1<areas.length && areas[face]<=target) face++;
   const u=Math.sqrt(rand()), v=rand()*u;
   if (anchors) { anchors[3*i]=face*3; anchors[3*i+1]=u; anchors[3*i+2]=v; }
   root.setScalar(0); n.setScalar(0);
   for (let j=0;j<3;j++) {
    const w = j===0 ? 1-u : j===1 ? u-v : v;
    const id = vertex(face*3+j);
    root.addScaledVector(a.fromBufferAttribute(position,id),w);
    n.addScaledVector(a.fromBufferAttribute(normal,id),w);
   }
   n.normalize();
   const {x,y,z} = root;
   const flow = .32*Math.sin(x*56+y*29+z*45)+.2*Math.sin(x*142-z*82+y*127);
   // Pile brushes down the back and forwards over the seat.
   a.set(flow+.4*(rand()-.5),-.73,.45+.32*(rand()-.5));
   a.addScaledVector(n,-a.dot(n));
   const length = lengthMm*.001*(.45+.65*rand());
   tip.copy(root).addScaledVector(n,length*(.58+.38*rand())).addScaledVector(a,length);
   root.toArray(xyz,6*i); tip.toArray(xyz,6*i+3);
   const light = (.7+.45*rand()+.25*flow)*(.96+.26*n.y);
   for(let k=0;k<3;k++) {
    rgba[8*i+k]=light*.63;
    rgba[8*i+4+k]=light*1.6;
   }
   rgba[8*i+3]=.29; rgba[8*i+7]=.17;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(xyz,3));
  geometry.setAttribute('color',new BufferAttribute(rgba,4));
  const lines = new LineSegments(geometry,material);
  // Keep each strand attached to its triangle as the mattress and rails flex.
  if (anchors && weights && morphs && mesh.geometry.morphTargetsRelative) {
   const delta = new Float32Array(position.count*3);
   const follow = () => {
    delta.fill(0);
    for (let k=0;k<weights.length;k++) {
     const weight=weights[k];
     if (!weight) continue;
     const change=morphs[k].array;
     for (let i=0;i<delta.length;i++) delta[i]+=change[i]*weight;
    }
    for (let i=0;i<count;i++) {
     const f=anchors[3*i], u=anchors[3*i+1], v=anchors[3*i+2];
     const a=vertex(f)*3,b=vertex(f+1)*3,c=vertex(f+2)*3;
     for (let j=0;j<3;j++) {
      const offset=delta[a+j]*(1-u)+delta[b+j]*(u-v)+delta[c+j]*v;
      xyz[i*6+j]=rest[i*6+j]+offset;
      xyz[i*6+j+3]=rest[i*6+j+3]+offset;
     }
    }
    geometry.attributes.position.needsUpdate=true;
   };
   const rest=xyz.slice();
   lines.frustumCulled=false;
   followers.set(lines,follow);
   follow();
  }
  lines.raycast = () => {};
  mesh.add(lines);
  strands.push(lines);
 }
 return () => {
  for (const lines of strands) { lines.removeFromParent(); lines.geometry.dispose(); }
  material.dispose();
 };
}
