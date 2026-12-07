import { CALIA_PRODUCTS, CALIA_VARIANTS } from './calia-assets.mjs';
import { orientTaylorSurfaces } from './calia-geometry.mjs';
import { splitChairSupport } from './calia-chair-support.mjs';
import { shapeTaylorVertex, splitTaylorCornerReturn, subdivideTaylorHem } from './calia-taylor-shape.mjs';

export function prepareCaliaGeometry(buffer, variantId, width, mirrored, { TDSLoader, Box3, Group, Mesh, Texture, Vector3, Matrix4, Float32BufferAttribute, mergeVertices }, customChair) {
  const variant = customChair ?? CALIA_VARIANTS[variantId];
  if (!variant || !variant.widths.includes(width)) throw new Error('Choose an available product configuration.');
  const loader = new TDSLoader();
  // Geometry and original material groups come from the supplied 3DS. Upholstery
  // maps are selected separately, so the loader must not fetch embedded paths.
  loader.readMap = () => new Texture();
  const source = loader.parse(buffer, '');
  // Some dealer files include drafting guides around the upholstery.
  for (const name of customChair?.ignoredMeshes ?? []) {
    const guide = source.getObjectByName(name);
    guide?.removeFromParent();
    guide?.geometry?.dispose();
  }
  const guides = [];
  source.traverse(node => { if (node.isMesh && !node.geometry.index?.count) guides.push(node); });
  for (const guide of guides) {
    guide.removeFromParent();
    guide.geometry.dispose();
  }
  source.updateMatrixWorld(true);
  const rawBounds = new Box3().setFromObject(source);
  const size = rawBounds.getSize(new Vector3()), center = rawBounds.getCenter(new Vector3());
  const bake = new Matrix4().makeRotationX(-Math.PI / 2).multiply(
    new Matrix4().makeTranslation(-center.x, -center.y, -rawBounds.min.z));
  const root = new Group();
  const taylor = variant.product === 'taylor';
  source.traverse(node => {
    if (!node.isMesh || !node.geometry.getAttribute('position')?.count) return;
    let geometry = node.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(bake, node.matrixWorld));
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      let x = positions.getX(i) / size.x * variant.defaultWidth / 100;
      if (width !== variant.defaultWidth) {
        const delta = (width - variant.defaultWidth) / 200;
        if (variant.rightModuleWidth) {
          const left = -variant.defaultWidth / 200;
          const seam = -left - variant.rightModuleWidth / 100;
          // Resize the straight section while retaining the factory width of the return.
          x = x >= seam ? x + delta : left - delta + (x - left) * (1 + 2 * delta / (seam - left));
        } else {
          const fixedArm = variantId === 'straight' ? .34 : .29, inner = variant.defaultWidth / 200 - fixedArm;
          x = x < -inner ? x - delta : x > inner ? x + delta : x * (inner + delta) / inner;
        }
      }
      const y = positions.getY(i) / size.z * variant.height / 100;
      const z = positions.getZ(i) / size.y * variant.depth / 100;
      positions.setXYZ(i, x, y, z);
    }
    geometry.deleteAttribute('normal'); geometry.deleteAttribute('uv');
    if (taylor) {
      const halfWidth = width / 200;
      const depth = variant.depth / 100;
      subdivideTaylorHem(geometry, halfWidth, Float32BufferAttribute);
      const taylorPositions = geometry.attributes.position;
      for (let i = 0; i < taylorPositions.count; i++) {
        const point = shapeTaylorVertex(taylorPositions.getX(i), taylorPositions.getY(i),
          taylorPositions.getZ(i), halfWidth, depth, variantId === 'corner');
        taylorPositions.setXYZ(i, ...point);
      }
    }
    const welded = mergeVertices(geometry, .00001); geometry.dispose(); geometry = welded;
    geometry.computeVertexNormals();
    const uv = new Float32Array(geometry.attributes.position.count * 2);
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const mixedTaylorReturn = variantId === 'corner' && node.name === 'FTE20_0'
      && !Array.isArray(node.material) && node.material.name === 'mat1';
    if (mixedTaylorReturn) splitTaylorCornerReturn(geometry);
    const multipleMaterials = Array.isArray(node.material);
    const materials = mixedTaylorReturn ? [node.material, node.material] : [node.material].flat();
    const supportNames = customChair?.baseMaterials ?? CALIA_PRODUCTS[variant.product]?.baseMaterials ?? [];
    const wholeSupport = customChair?.baseMeshes?.includes(node.name) ?? false;
    const baseMaterialSlots = mixedTaylorReturn ? [true,false] : materials.map(material=>wholeSupport||supportNames.includes(material.name));
    const accentMaterialSlots = materials.map(material=>!wholeSupport&&!!customChair?.accentMaterials?.includes(material.name));
    if(customChair?.basePartHeight && splitChairSupport(geometry,customChair.basePartHeight,materials.length,customChair.basePartBottomLimit)){
      materials.push(materials[0]);
      baseMaterialSlots.push(true);
      accentMaterialSlots.push(false);
    }
    const mesh = new Mesh(geometry,multipleMaterials||materials.length>1?materials:materials[0]);
    mesh.userData.baseMaterialSlots = baseMaterialSlots;
    mesh.userData.accentMaterialSlots = accentMaterialSlots;
    mesh.userData.accentMaterial = customChair?.accentMaterial;
    mesh.name = node.name; mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh);
  });
  source.traverse(node => { if (node.isMesh) node.geometry.dispose(); });
  const surfaceRepair = orientTaylorSurfaces(root);
  if (mirrored) root.scale.x = -1;
  root.userData = { product: variant.product, variant: variantId, width, depth: variant.depth, height: variant.height, mirrored,
    surfaceRepair, parametric: width !== variant.defaultWidth };
  return root;
}
