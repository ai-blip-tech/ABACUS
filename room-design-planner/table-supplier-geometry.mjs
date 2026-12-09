import {BufferGeometry, Float32BufferAttribute} from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

export const fixedBlackTubeFinish = {name:'fixed black tube',color:'#101010',roughness:.72,metalness:.1};

export function copyTriangles(source, points) {
 const part = new BufferGeometry();
 for (const [name, attribute] of Object.entries(source.attributes)) {
  const values = new Float32Array(points.length * attribute.itemSize);
  points.forEach((index, i) => values.set(attribute.array.subarray(index * attribute.itemSize, (index + 1) * attribute.itemSize), i * attribute.itemSize));
  part.setAttribute(name, new Float32BufferAttribute(values, attribute.itemSize));
 }
 return part;
}

export function connectedTableGeometry(geometry, tolerance) {
 const source = geometry.index ? geometry.toNonIndexed() : geometry;
 const positions = new BufferGeometry().setAttribute('position', source.getAttribute('position'));
 const index = mergeVertices(positions, tolerance).getIndex();
 const parent = Array.from({length:index.count}, (_, i) => i);
 function component(i) {
  while (parent[i] !== i) {
   parent[i] = parent[parent[i]];
   i = parent[i];
  }
  return i;
 }
 for (let i = 0; i < index.count; i += 3) {
  const a = component(index.getX(i));
  parent[component(index.getX(i + 1))] = a;
  parent[component(index.getX(i + 2))] = a;
 }
 const parts = new Map();
 for (let i = 0; i < index.count; i++) {
  const key = component(index.getX(i));
  if (!parts.has(key)) parts.set(key, []);
  parts.get(key).push(i);
 }
 return [...parts.values()].map(points => copyTriangles(source, points));
}
