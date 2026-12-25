import {useCallback, useEffect, useMemo, useLayoutEffect, useRef, useState, Suspense, Component, type ReactNode} from 'react';
import {Canvas, useFrame, useThree, type ThreeEvent} from '@react-three/fiber';
import {ContactShadows, Edges, Html, OrbitControls, useGLTF} from '@react-three/drei';
import {AnimationMixer, Box3, BoxGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Matrix3, MathUtils, Mesh, MeshStandardMaterial, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type AnimationClip, type Material, type Matrix4} from 'three';
import {attachPile, updateMovingPile} from './giovannetti-pile';
import {prepareContinuousSwatch} from '../public/calia-configurator/calia-texture.mjs';
import {CabinetPhoto, type CaptureCabinet} from './cabinet-photo';
import {loadCaliaWoodTexture} from './calia-wood-finish';
import {saloniBackrestGuides} from './saloni-backrest-guides';
import type {SaloniTableFinish, SaloniWoodModuleFinish} from '../lib/saloni-module-finishes';
import {useFurnitureLanguage} from './furniture-language';
import type {ModularSofaTableMount} from './calia-modular-sofa-layout';
import {CaliaModularSofaDrag, type CaliaModularSofaInteraction, type CaliaOrbitRef} from './calia-modular-sofa-drag';
import {SaloniHeadboardDrag, type SaloniHeadboardInteraction} from './saloni-headboard-drag';
import type {NightstandFinish, NightstandFinishes} from './saloni-nightstands';
import type {DiningFinish, DiningFinishes} from './saloni-dining-tables';
import {fitSlabMap} from './table-slab-texture';
import type {BedNightstandSide} from './saloni-bed-nightstands';

export type SaloniSample = {id: string; label: string; image: string; color: string; textureImage?: string; textureRepeatScale?: number; pileMm?: number; weaveBias?: number; reliefMm?: number; surfaceRoughness?: number};
type SaloniSupportAppearance = {lacquer?: boolean; image?: string; color?: string; fabric?: boolean};
type BackrestMotion = {travel: number; tilt: number; chromeMounts?: boolean; mountColor?: string; guideDirection?: readonly [number, number]};
export type SaloniGeometry = {
 zones?: string[];
 id: string;
 file: string;
 dimensions: [number, number, number];
 module: boolean;
 supports: boolean;
 label?: string;
 article?: string;
 leatherArticle?: string;
 priceReferenceArticle?: string;
 priceSupport?: string;
 supportIds?: string[];
 seatHeight?: number;
 armrestPatchworkArticle?: string;
 base?: "wood" | "swivel";
 insertUpholstery?: boolean;
 poufPatchworkArticle?: string;
 bolsterUpholstery?: boolean;
 piping?: boolean | 'leather';
 seatMeasurements?: {depth?: number; armrestWidth?: number};
 bedSize?: [number, number];
 sleepingArea?: [number, number];
 bedBase?: string;
 bedScale?: [number, number, number];
 bedMattress?: {elevation: number; offset: number; file?: string; fittedSize?: [number, number]};
 backrestMotion?: BackrestMotion;
 armrestTravel?: number;
 ceramicArmrest?: boolean;
 extensionOpen?: boolean;
 swivelPivot?: string;
};
type SaloniArmrestAppearance = {ceramic: SaloniSample; leather?: SaloniSample};
type Petals = {samples: SaloniSample[]; select: (index:number) => void};
export type SaloniPart = {petals?: Petals; id: string; geometry: SaloniGeometry; offset: readonly [number, number]; rotationY: number; elevation?: number; scale?: [number, number, number]; fabric?: SaloniSample; tableFinish?: SaloniTableFinish; fixedWoodFinish?: SaloniWoodModuleFinish; armrest?: SaloniArmrestAppearance; leatherOnly?: boolean; tableMount?: ModularSofaTableMount; tableBrackets?: boolean; nightstandFinishes?: NightstandFinishes; diningFinishes?: DiningFinishes; bedNightstand?: BedNightstandSide};
const selectionColor = new Color('#b52b46');
const photoMounted = () => {};
const cavalliBackrestMotion: BackrestMotion = {travel: .4, tilt: 10};

class ModelError extends Component<{children: ReactNode; onError: () => void}, {failed: boolean}> {
 state = {failed: false};
 static getDerivedStateFromError() { return {failed: true}; }
 componentDidCatch() { this.props.onError(); }
 render() { return this.state.failed ? null : this.props.children; }
}

function projectFinish(material: MeshStandardMaterial, transform: Matrix4, width: number, length = width, horizontal = false) {
 const normalTransform = new Matrix3().getNormalMatrix(transform);
 const balanceWeave = {value: false};
 material.userData.balanceWeave = balanceWeave;
 const weaveBias = {value: 0};
 material.userData.weaveBias = weaveBias;
 const relief = {value: 0};
 material.userData.finishRelief = relief;
 const repeatScale = {value: 1};
 material.userData.finishRepeatScale = repeatScale;
 material.customProgramCacheKey = () => `saloni-finish-projection-${width}-${length}-${horizontal}`;
 material.onBeforeCompile = shader => {
  shader.uniforms.saloniSurfaceTransform = {value: transform};
  shader.uniforms.saloniNormalTransform = {value: normalTransform};
  shader.uniforms.saloniBalanceWeave = balanceWeave;
  shader.uniforms.saloniWeaveBias = weaveBias;
  shader.uniforms.saloniRelief = relief;
  shader.uniforms.saloniFinishRepeatScale = repeatScale;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
   uniform mat4 saloniSurfaceTransform;
   uniform mat3 saloniNormalTransform;
   varying vec3 saloniSurfacePosition;
   varying vec3 saloniSurfaceNormal;
  `).replace('#include <begin_vertex>', `#include <begin_vertex>
   saloniSurfacePosition = (saloniSurfaceTransform * vec4(position, 1.0)).xyz;
   saloniSurfaceNormal = normalize(saloniNormalTransform * normal);
  `);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
   uniform float saloniFinishRepeatScale;
   uniform float saloniRelief;
   uniform bool saloniBalanceWeave;
   uniform float saloniWeaveBias;
   varying vec3 saloniSurfacePosition;
   varying vec3 saloniSurfaceNormal;
  `).replace('#include <map_fragment>', `
   #ifdef USE_MAP
    vec2 tile = vec2(${width}, ${length}) * saloniFinishRepeatScale;
    if (saloniRelief > 0.0) tile.y *= 0.875; // Relief textures use an 8:7 repeat
    vec3 weights = pow(abs(normalize(saloniSurfaceNormal)), vec3(saloniRelief > 0.0 ? 14.0 : 6.0));
    weights /= max(dot(weights, vec3(1.0)), 0.0001);
    // Avoid aliasing when repeated yarns become narrower than a screen pixel.
    vec4 sampleTexel;
    float bias = 0.0;
    if (saloniWeaveBias > 0.0) {
     float span = max(length(dFdx(saloniSurfacePosition)), length(dFdy(saloniSurfacePosition)));
     float footprint = span * float(textureSize(map, 0).x) / tile.x;
     bias = saloniWeaveBias * smoothstep(0.7, 2.5, footprint);
     float lod = max(0.0, log2(max(footprint, 0.001)) + bias);
     sampleTexel = textureLod(map, saloniSurfacePosition.zy / tile, lod) * weights.x
                     + textureLod(map, saloniSurfacePosition.xz / tile, lod) * weights.y
                     + textureLod(map, saloniSurfacePosition.${horizontal ? 'yx' : 'xy'} / tile, lod) * weights.z;
     float fade = smoothstep(1.5, 4.5, footprint) * min(0.88, saloniWeaveBias * 0.76);
     vec4 average = textureLod(map, vec2(0.5), 10.0);
     if (saloniBalanceWeave) {
      // Paolina's scan repeats an illumination band. Remove only the broad
      // variation from colour and relief, keeping the yarn detail up close.
      float low = 4.5;
      if (lod < low) {
       vec4 localMean = textureLod(map, saloniSurfacePosition.zy / tile, low) * weights.x
                      + textureLod(map, saloniSurfacePosition.xz / tile, low) * weights.y
                      + textureLod(map, saloniSurfacePosition.${horizontal ? 'yx' : 'xy'} / tile, low) * weights.z;
       sampleTexel = clamp(average + sampleTexel - localMean, 0.0, 1.0);
      }
      fade = max(fade, smoothstep(2.6, low, lod));
     }
     sampleTexel = mix(sampleTexel, average, fade);
    } else {
     sampleTexel = texture2D(map, saloniSurfacePosition.zy / tile) * weights.x
                     + texture2D(map, saloniSurfacePosition.xz / tile) * weights.y
                     + texture2D(map, saloniSurfacePosition.${horizontal ? 'yx' : 'xy'} / tile) * weights.z;
    }
    diffuseColor.rgb *= sampleTexel.rgb;
   #endif
  `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
   #ifdef USE_MAP
    // Fabric relief stores height in alpha. Perturb the surface without changing opacity.
    if (saloniRelief > 0.0) {
     vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
     vec3 r1 = cross(py, normal), r2 = cross(normal, px);
     float det = dot(px, r1);
     vec3 grad = dFdx(sampleTexel.a) * r1 + dFdy(sampleTexel.a) * r2;
     normal = normalize(normal - sign(det) * saloniRelief * exp2(-2.0 * bias) * grad / max(abs(det), 1e-10));
    }
   #endif
  `);
 };
}

function useSurfaceFinish(materials: MeshStandardMaterial[], sample?: SaloniSample, fallback = '#b6a58f', roughness = .95) {
 const invalidate = useThree(state => state.invalidate);
 useEffect(() => {
  if (!materials.length) return;
  for (const material of materials) {
   material.color.set(sample?.color ?? fallback);
   const repeatScale = material.userData.finishRepeatScale;
   if (material.userData.balanceWeave) material.userData.balanceWeave.value = sample?.id.startsWith('paonia-') ?? false;
   if (material.userData.weaveBias) material.userData.weaveBias.value = sample?.weaveBias ?? 0;
   if (material.userData.finishRelief) material.userData.finishRelief.value = (sample?.reliefMm ?? 0) * .001;
   if (repeatScale) repeatScale.value = sample?.textureRepeatScale ?? 1;
   material.roughness = sample?.surfaceRoughness ?? roughness;
   material.metalness = 0;
  }
  invalidate();
  if (!sample) return;
  let active = true;
  const texture = new TextureLoader().load(sample.textureImage ?? sample.image, loaded => {
   if (!active) return;
   if (!sample.textureImage) prepareContinuousSwatch(loaded, {});
   for (const material of materials) {
    material.color.set('#ffffff');
    material.map = loaded;
    material.needsUpdate = true;
   }
   invalidate();
  });
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = sample.textureRepeatScale ? RepeatWrapping : MirroredRepeatWrapping;
  texture.anisotropy = sample.weaveBias ? 1 : 4;
  return () => {
   active = false;
   for (const material of materials) {
    if (material.map !== texture) continue;
    material.map = null;
    material.needsUpdate = true;
   }
   texture.dispose();
  };
 }, [sample, materials, fallback, roughness, invalidate]);
}

function backrestMountRun(mesh: Mesh, bounds: Box3, origin: Vector3, axis: Vector3) {
 const vertices = mesh.geometry.attributes.position;
 const point = new Vector3();
 const lowerEdge = MathUtils.lerp(bounds.min.y, bounds.max.y, .24);
 const cross = new Vector3(axis.z, 0, -axis.x);
 let front = -Infinity;
 let rear = Infinity;
 for (let i = 0; i < vertices.count; i++) {
  point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
  if (point.y > lowerEdge) continue;
  point.sub(origin);
  if (Math.abs(point.dot(cross)) > .07) continue;
  const run = point.dot(axis);
  front = Math.max(front, run);
  rear = Math.min(rear, run);
 }
 return Number.isFinite(front) ? MathUtils.lerp(rear, front, .63) : bounds.getCenter(point).sub(origin).dot(axis);
}

type SupportMaterial = {material: MeshStandardMaterial; color: Color; roughness: number; metalness: number};

function useSupportFinish(surfaces: SupportMaterial[], support?: SaloniSupportAppearance, metal?: boolean) {
 const invalidate = useThree(state => state.invalidate);
 useEffect(() => {
  for (const {material, color, roughness, metalness} of surfaces) {
   material.color.set(support?.color ?? color);
   material.roughness = support?.lacquer ? .28 : support ? metal ? .35 : support.fabric ? .95 : .58 : roughness;
   material.metalness = support ? metal && !support.lacquer ? .58 : 0 : metalness;
   if (material.map) {
    material.map = null;
    material.needsUpdate = true;
   }
  }
  invalidate();
  if (!support?.image || metal || !surfaces.length) return;
  let active = true;
  const loading = support.fabric
   ? new TextureLoader().loadAsync(support.image).then(texture => {
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.anisotropy = 4;
    prepareContinuousSwatch(texture, {});
    return texture;
   })
   : loadCaliaWoodTexture(support.image);
  let fabricTexture: Awaited<typeof loading> | undefined;
  loading.then(texture => {
   if (support.fabric) {
    if (!active) {texture.dispose(); return;}
    fabricTexture = texture;
   }
   if (!active) return;
   for (const {material} of surfaces) {
    material.color.set('#ffffff');
    material.map = texture;
    material.needsUpdate = true;
   }
   invalidate();
  }).catch(() => { /* Use the sampled color while the image is unavailable. */ });
  return () => {
   active = false;
   if (fabricTexture) {
    for (const {material} of surfaces) {
     if (material.map === fabricTexture) {material.map = null; material.needsUpdate = true;}
    }
    fabricTexture.dispose();
   }
  };
 }, [support, metal, surfaces, invalidate]);
}

function useTableExtension(object: Group, clip: AnimationClip | undefined, open: boolean | undefined, onSettled?: (open: boolean) => void, staged = false) {
 const invalidate = useThree(state => state.invalidate);
 const motion = useMemo(() => {
  if (!clip) return;
  const mixer = new AnimationMixer(object);
  const action = mixer.clipAction(clip).play();
  action.paused = true;
  const wings = object.getObjectsByProperty('visible', true).filter(part => part.userData.tableExtension);
  return {
   progress: undefined as number | undefined,
   from: 0,
   elapsed: 0,
   apply(progress: number) {
    action.time = progress * clip.duration;
    mixer.update(0);
    if (staged) updateMovingPile(object);
    for (const wing of wings) wing.visible = progress > 0;
    this.progress = progress;
   },
  };
 }, [object, clip, staged]);
 useLayoutEffect(() => {
  if (!motion || open === undefined) return;
  const target = Number(open);
  if (motion.progress === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches) motion.apply(target);
  motion.from = motion.progress!;
  motion.elapsed = 0;
  if (motion.progress === target) onSettled?.(open);
  invalidate();
 }, [motion, open, onSettled, invalidate]);
 useFrame((_, delta) => {
  if (!motion || open === undefined || motion.progress === Number(open)) return;
  motion.elapsed += Math.min(delta, .065);
  const time = Math.min(1, motion.elapsed / (staged ? 3.6 * Math.abs(Number(open) - motion.from) : 1.1));
  motion.apply(MathUtils.lerp(motion.from, Number(open), staged ? time : MathUtils.smoothstep(time, 0, 1)));
  if (time === 1) onSettled?.(open);
  else invalidate();
 });
}

function PetalModel({object, surfaces, petals}: {object: Group; surfaces: MeshStandardMaterial[][]; petals: Petals}) {
 const {t} = useFurnitureLanguage();
 const [menu, setMenu] = useState<{index:number; point:Vector3}>();
 const invalidate = useThree(state => state.invalidate);
 useEffect(() => {
  if (!menu) return;
  const material = surfaces[menu.index][0];
  const original = material.emissive.clone();
  material.emissive.copy(selectionColor).multiplyScalar(.32);
  invalidate();
  const dismiss = (event: PointerEvent) => {
   if (!(event.target instanceof Element && event.target.closest('[data-calia-modular-controls]'))) setMenu(undefined);
  };
  const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(undefined); };
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('keydown', escape);
  return () => {
   material.emissive.copy(original);
   invalidate();
   document.removeEventListener('pointerdown', dismiss, true);
   document.removeEventListener('keydown', escape);
  };
 }, [menu, surfaces, invalidate]);
 function show(event: ThreeEvent<MouseEvent>) {
  const index = event.object.userData.petalIndex;
  if (!Number.isInteger(index) || event.delta > 5) return;
  event.nativeEvent.preventDefault();
  event.stopPropagation();
  const point = object.worldToLocal(event.point.clone());
  point.y += .10;
  setMenu({index, point});
 }
 return <>
  <primitive object={object} dispose={null} onContextMenu={show} onDoubleClick={show}
   onClick={(event: ThreeEvent<MouseEvent>) => {
    if ((event.nativeEvent as PointerEvent).pointerType === 'touch') show(event);
   }}/>
  {surfaces.map((materials, i) => <PetalFinish key={i} object={object} surfaces={materials} sample={petals.samples[i]}/>)}
  {menu && <Html center wrapperClass="rd-calia-modular-upholstery-overlay" position={menu.point} zIndexRange={[15,10]}>
   <div className="rd-calia-modular-controls" data-calia-modular-controls onPointerDown={event => event.stopPropagation()}>
    <button type="button" className="rd-calia-modular-upholstery" onClick={() => {
     petals.select(menu.index);
     setMenu(undefined);
    }}>{t('Изменить обивку')}</button>
   </div>
  </Html>}
 </>;
}

function PetalFinish({object, surfaces, sample}: {object: Group; surfaces: MeshStandardMaterial[]; sample: SaloniSample}) {
 useSurfaceFinish(surfaces, sample);
 const invalidate = useThree(state => state.invalidate);
 useEffect(() => {
  if (!sample.pileMm) return;
  const dispose = attachPile(object, surfaces, sample.color, sample.pileMm);
  invalidate();
  return dispose;
 }, [object, surfaces, sample, invalidate]);
 return null;
}

function Furniture({file, petals, id, tableFinish, armrest, fabric, pipingFabric, leatherPiping, leatherOnly, insertFabric, insertLeather, insertFollowsFabric, support, metal, castSupport, surfaceFinishes, diningTop, extensionOpen, onExtensionSettled, swivelPivot, swivelAngle, onReady, backrestMotion = cavalliBackrestMotion, armrestTravel = 0, selectsModuleOnDoubleClick}: {
 file: string;
 petals?: Petals;
 id: string;
 tableFinish?: SaloniWoodModuleFinish;
 armrest?: SaloniArmrestAppearance;
 fabric?: SaloniSample;
 pipingFabric?: SaloniSample;
 leatherPiping?: boolean;
 leatherOnly?: boolean;
 insertFabric?: SaloniSample;
 insertLeather?: boolean;
 insertFollowsFabric?: boolean;
 support?: SaloniSupportAppearance;
 castSupport?: SaloniSupportAppearance & {metal?: boolean};
 surfaceFinishes?: NightstandFinishes;
 diningTop?: DiningFinish;
 extensionOpen?: boolean;
 onExtensionSettled?: (open: boolean) => void;
 swivelPivot?: string;
 swivelAngle?: number;
 metal?: boolean;
 onReady: (id: string) => void;
 backrestMotion?: BackrestMotion;
 armrestTravel?: number;
 selectsModuleOnDoubleClick: boolean;
}) {
 const {scene, animations} = useGLTF(file, false, true);
 const invalidate = useThree(state => state.invalidate);
 const canvas = useThree(state => state.gl.domElement);
 const isTable = !!tableFinish;
 const hasDiningTop = !!diningTop;
 const mountColor = backrestMotion.mountColor ?? (backrestMotion.chromeMounts ? '#c4cbd0' : undefined);
 const {object, petalSurfaces, upholstery, piping, insertUpholstery, bendingArmCover, armrestCover, armrestCeramic, base, casting, tabletop, nightstandSurfaces, diningTopMeshes, diningTopSize, movingParts, railGeometry} = useMemo(() => {
  const cloned = scene.clone(true);
  const petalSurfaces: MeshStandardMaterial[][] = [];
  const upholstery: MeshStandardMaterial[] = [];
  const piping: MeshStandardMaterial[] = [];
  const insertUpholstery: MeshStandardMaterial[] = [];
  const bendingArmCover: MeshStandardMaterial[] = [];
  const armrestCover: MeshStandardMaterial[] = [];
  const armrestCeramic: MeshStandardMaterial[] = [];
  const tabletop: MeshStandardMaterial[] = [];
  const base: SupportMaterial[] = [];
  const casting: SupportMaterial[] = [];
  const nightstandSurfaces = new Map<keyof NightstandFinishes, MeshStandardMaterial[]>();
  const diningTopMeshes = new Set<Mesh>();
  const backrestAttachments = new Set<Mesh>();
  const slidingBacks: {mesh: Mesh; material: MeshStandardMaterial}[] = [];
  const slidingArms: typeof slidingBacks = [];
  const slidingSeats: typeof slidingBacks = [];
  const bendingArms = new Map<string, typeof slidingBacks>();
  const sideGuides: Mesh[] = [];
  cloned.updateMatrixWorld(true);
  cloned.traverse(node => {
   if (!(node instanceof Mesh)) return;
   const cloneMaterial = (source: Material) => {
    const material = source.clone();
    material.side = DoubleSide;
    if (!(material instanceof MeshStandardMaterial)) return material;
    const isBackrest = material.name.startsWith('saloni-dss-backrest');
    const isSlidingArm = armrestTravel > 0 && material.name === 'saloni-panamera-sliding-arm';
    const isSlidingSeat = material.name.startsWith('saloni-dbs-seat-') && Boolean(node.morphTargetInfluences?.length);
    const isBendingArm = material.name.startsWith('saloni-arm-bend-') && Boolean(node.morphTargetInfluences?.length);
    const petal = /^saloni-upholstery-([0-8])$/.exec(material.name);
    if (petal && file.includes('gio-')) {
     const index = Number(petal[1]);
     projectFinish(material, node.matrixWorld.clone(), .075);
     node.userData.petalIndex = index;
     (petalSurfaces[index] ??= []).push(material);
    }
    if (material.name === 'saloni-upholstery' || isBackrest || isSlidingArm || isSlidingSeat || material.name === 'saloni-dss-pillow') {
     projectFinish(material, node.matrixWorld.clone(), .075);
     upholstery.push(material);
    }
    if (material.name === 'saloni-piping') {
     projectFinish(material, node.matrixWorld.clone(), .075);
     piping.push(material);
    }
    if (isBackrest) slidingBacks.push({mesh: node, material});
    if (isSlidingArm) slidingArms.push({mesh: node, material});
    if (isSlidingSeat) slidingSeats.push({mesh: node, material});
    if (isBendingArm) {
     projectFinish(material, node.matrixWorld.clone(), .075);
     bendingArmCover.push(material);
     const segments = bendingArms.get(material.name) ?? [];
     segments.push({mesh: node, material});
     bendingArms.set(material.name, segments);
    }
    if (material.name === 'saloni-panamera-arm-guide') sideGuides.push(node);
    if (material.name === 'saloni-dss-pillow' || material.name.startsWith('saloni-dss-label')) backrestAttachments.add(node);
    if (material.name === 'saloni-upholstery-insert') {
     projectFinish(material, node.matrixWorld.clone(), .12);
     insertUpholstery.push(material);
    }
    if (material.name === 'saloni-armrest-cover') {
     node.userData.furnitureArmrest = 'armrest-cover';
     projectFinish(material, node.matrixWorld.clone(), .09);
     armrestCover.push(material);
    }
    if (material.name === 'saloni-armrest-ceramic') {
     node.userData.furnitureArmrest = 'armrest-ceramic';
     projectFinish(material, node.matrixWorld.clone(), .33, .50);
     armrestCeramic.push(material);
    }
    if (isTable && (material.name === 'saloni-table-finish' || material.name === 'saloni-table-finish-horizontal')) {
     projectFinish(material, node.matrixWorld.clone(), .38, .63, material.name.endsWith('-horizontal'));
     tabletop.push(material);
    }
    if (material.name === 'saloni-casting') {
     casting.push({material, color: material.color.clone(), roughness: material.roughness, metalness: material.metalness});
    }
    if (material.name === 'saloni-support') {
     // The Saloni swatches have vertical grain. Project in furniture units even
     // when the input mesh has UVs, since the original UV scale varies by part.
     projectFinish(material, node.matrixWorld.clone(), .085, .26);
     base.push({material, color: material.color.clone(), roughness: material.roughness, metalness: material.metalness});
    }
    const finishMatch = /^saloni-(nightstand|finish)-(body|front|top|feet|plinth)$/.exec(material.name);
    if (finishMatch) {
     const surface = finishMatch[2] as keyof NightstandFinishes;
     const materials = nightstandSurfaces.get(surface) ?? [];
     if (hasDiningTop && material.name === 'saloni-finish-top') diningTopMeshes.add(node);
     else if (finishMatch[1] === 'nightstand') projectFinish(material, node.matrixWorld.clone(), .42, .65);
     else projectFinish(material, node.matrixWorld.clone(), surface === 'top' ? 1.10 : .34, surface === 'top' ? 1.60 : .50, surface === 'top');
     nightstandSurfaces.set(surface, [...materials, material]);
    }
    return material;
   };
   node.material = Array.isArray(node.material) ? node.material.map(cloneMaterial) : cloneMaterial(node.material);
  });
  const slabBounds = new Box3();
  for (const mesh of diningTopMeshes) slabBounds.expandByObject(mesh, true);
  const slabCenter = slabBounds.getCenter(new Vector3());
  const slabSize = slabBounds.getSize(new Vector3());
  const point = new Vector3();
  for (const mesh of diningTopMeshes) {
   mesh.geometry = mesh.geometry.clone();
   const position = mesh.geometry.getAttribute('position');
   const uv = new Float32Array(position.count * 2);
   for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).sub(slabCenter);
    // Across the slab on U, along its length on V, as in the Normobler table models.
    uv[2 * i] = .5 + point.z / slabSize.z;
    uv[2 * i + 1] = .5 - point.x / slabSize.x;
   }
   mesh.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  }
  const diningTopSize = diningTopMeshes.size ? {widthMm: slabSize.x * 1000, depthMm: slabSize.z * 1000} : undefined;
  const guides = mountColor ? saloniBackrestGuides(file) : [];
  const railGeometry = guides.length && slidingBacks.length ? new BoxGeometry(1, .012, 1) : undefined;
  const backrestBounds = slidingBacks.map(({mesh}) => new Box3().setFromObject(mesh));
  const backrestCenters = backrestBounds.map(bounds => (bounds.min.x + bounds.max.x) / 2);
  const backrests = slidingBacks.map((slidingBack, index) => {
   const bounds = backrestBounds[index];
   const pivot = new Group();
   bounds.getCenter(pivot.position);
   pivot.position.y = bounds.min.y;
   cloned.add(pivot);
   pivot.attach(slidingBack.mesh);
   slidingBack.mesh.userData.furnitureBackrest = true;
   const rails = railGeometry ? guides.filter(({rear}) => backrestCenters.every((center, other) =>
    other === index || Math.abs(rear[0] - pivot.position.x) < Math.abs(rear[0] - center),
   )).map(({rear, front, height, width, anchorHeight}) => {
    const material = new MeshStandardMaterial({color: mountColor, metalness: .56, roughness: .27});
    const rail = new Mesh(railGeometry, material);
    rail.scale.x = width;
    rail.visible = false;
    rail.raycast = () => {};
    cloned.add(rail);
    const frontPoint = new Vector3(front[0], height, front[1]);
    const guideAxis = new Vector3(front[0] - rear[0], 0, front[1] - rear[1]).normalize();
    const anchor = anchorHeight === undefined ? undefined
     : new Vector3(rear[0], anchorHeight, rear[1]).sub(pivot.position);
    if (!anchor) frontPoint.addScaledVector(guideAxis, -.018);
    const bracketRun = anchor ? 0 : backrestMountRun(slidingBack.mesh, bounds, frontPoint, guideAxis);
    return {rail, frontPoint, guideAxis, bracketRun, anchor};
   }) : [];
   const direction = backrestMotion.guideDirection;
   const slideAxis = rails.length
    ? rails.reduce((axis, {guideAxis}) => axis.add(guideAxis), new Vector3()).normalize()
    : direction ? new Vector3(direction[0], 0, direction[1]).normalize() : new Vector3(0, 0, 1);
   return {...slidingBack, pivot, rails, slideAxis, travel: backrestMotion.travel, tilt: backrestMotion.tilt,
    tiltAxis: direction ? new Vector3(slideAxis.z, 0, -slideAxis.x) : new Vector3(1, 0, 0), sideGuides: [] as Mesh[],
    initialX: pivot.position.x, initialDepth: pivot.position.z,
    open: false, progress: 0, clickTimer: undefined as number | undefined};
  });
  for (const mesh of backrestAttachments) {
   const {x} = new Box3().setFromObject(mesh).getCenter(new Vector3());
   const closest = backrests.reduce<(typeof backrests)[number] | undefined>((best, rest) =>
    !best || Math.abs(rest.pivot.position.x - x) < Math.abs(best.pivot.position.x - x) ? rest : best, undefined);
   closest?.pivot.attach(mesh);
  }
  const arms = slidingArms.map(arm => {
   const pivot = new Group();
   new Box3().setFromObject(arm.mesh).getCenter(pivot.position);
   cloned.add(pivot);
   pivot.attach(arm.mesh);
   arm.mesh.userData.furnitureMovingArmrest = true;
   const guides = sideGuides.filter(guide =>
    Math.sign(new Box3().setFromObject(guide).getCenter(new Vector3()).x) === Math.sign(pivot.position.x),
   );
   for (const guide of guides) {
    pivot.attach(guide);
    guide.visible = false;
    guide.raycast = () => {};
   }
   return {...arm, pivot, rails: [], sideGuides: guides, slideAxis: new Vector3(-Math.sign(pivot.position.x), 0, 0),
    travel: armrestTravel, tilt: 0, tiltAxis: new Vector3(1, 0, 0),
    initialX: pivot.position.x, initialDepth: pivot.position.z,
    open: false, progress: 0, clickTimer: undefined as number | undefined};
  });
  const seats = slidingSeats.map(seat => ({
   ...seat, morph: seat.mesh.morphTargetInfluences!, open: false, progress: 0, clickTimer: undefined as number | undefined,
  }));
  const bends = [...bendingArms.values()].map(surfaces => ({
   surfaces, bend: surfaces.map(({mesh}) => mesh.morphTargetInfluences!),
   open: false, progress: 0, clickTimer: undefined as number | undefined,
  }));
  const singleMeshMotions = [...backrests, ...arms, ...seats].map(part => ({...part, surfaces: [part]}));
  return {object: cloned, petalSurfaces, upholstery, piping, insertUpholstery, bendingArmCover, armrestCover, armrestCeramic, base, casting, tabletop, nightstandSurfaces, diningTopMeshes, diningTopSize,
   movingParts: [...singleMeshMotions, ...bends], railGeometry};
 }, [scene, file, isTable, hasDiningTop, mountColor, backrestMotion, armrestTravel]);

 useTableExtension(object, animations.find(clip => clip.name === 'Extend'), extensionOpen, onExtensionSettled, file.includes('gio-anfibio-'));

 useEffect(() => {
  onReady(id);
  return () => {
   railGeometry?.dispose();
   for (const mesh of diningTopMeshes) mesh.geometry.dispose();
   object.traverse(node => {
    if (!(node instanceof Mesh)) return;
    for (const material of [node.material].flat()) material.dispose();
   });
  };
 }, [object, id, onReady, railGeometry, diningTopMeshes]);

 useEffect(() => {
  let active = true;
  const updates = [...nightstandSurfaces].flatMap(([surface, materials]) => {
   const finish: NightstandFinish | undefined = surfaceFinishes?.[surface];
   const topFinish = surface === 'top' ? diningTop : undefined;
   if (!finish) return [];
   for (const material of materials) {
    material.color.set(finish.color);
    material.roughness = finish.roughness;
    material.metalness = finish.metalness ?? 0;
   }
   if (!finish.textured || !finish.image) return [];
   const texture = new TextureLoader().load(finish.image, loaded => {
    if (!active) return;
    if (topFinish && diningTopSize) {
     const {width, height} = loaded.image as HTMLImageElement;
     // Swatches without factory slab dimensions still use one centered crop at the original aspect ratio.
     const scale = Math.max(diningTopSize.depthMm / width, diningTopSize.widthMm / height);
     fitSlabMap({texture: loaded, widthMm: topFinish.slabWidthMm ?? height * scale,
      heightMm: topFinish.slabHeightMm ?? width * scale}, diningTopSize);
     // Factory reeded swatches run along V, parallel to Audrey's long edge.
     if (topFinish.id.startsWith('reeded-glass-')) {
      loaded.wrapS = loaded.wrapT = MirroredRepeatWrapping;
      loaded.repeat.set(1.65, 1.65 * diningTopSize.widthMm / diningTopSize.depthMm * width / height);
      loaded.offset.set(0, 0);
     }
     // Center the small Odin / ARC insert on the darker vein of the BCAP slab.
     if (file.endsWith('/odin-animated.glb') && topFinish.cabinetDecor === 'SPA6-BCAP-SHN') {
      const {x: u, y: v} = loaded.repeat;
      loaded.offset.set(Math.min(1 - u, .72 - u / 2), Math.min(1 - v, .71 - v / 2));
     }
    }
    for (const material of materials) {
     material.color.set('#fff');
     material.map = loaded;
     material.needsUpdate = true;
    }
    invalidate();
   });
   texture.colorSpace = SRGBColorSpace;
   if (topFinish) {
    texture.flipY = false;
    texture.anisotropy = 4;
   } else {
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
   }
   return [{texture, materials}];
  });
  if (nightstandSurfaces.size) invalidate();
  return () => {
   active = false;
   for (const {texture, materials} of updates) {
    for (const material of materials) {
     if (material.map !== texture) continue;
     material.map = null;
     material.needsUpdate = true;
    }
    texture.dispose();
   }
  };
 }, [file, surfaceFinishes, nightstandSurfaces, diningTop, diningTopSize, invalidate]);

 useSurfaceFinish(upholstery, fabric, undefined, leatherOnly ? .7 : .95);
 useEffect(() => {
  if (!fabric?.pileMm || !upholstery.length) return;
  const dispose = attachPile(object, upholstery, fabric.color, fabric.pileMm);
  invalidate();
  return dispose;
 }, [object, upholstery, fabric?.pileMm, fabric?.color, invalidate]);
 useSurfaceFinish(bendingArmCover, insertFabric ?? fabric, undefined, (insertFabric ? insertLeather : leatherOnly) ? .7 : .95);
 useSurfaceFinish(piping, pipingFabric ?? (leatherPiping ? undefined : fabric),
  leatherPiping ? '#3d2c24' : undefined, leatherPiping || !pipingFabric && leatherOnly ? .7 : .95);
 useSurfaceFinish(insertUpholstery, insertFollowsFabric ? insertFabric ?? fabric : insertFabric,
  insertFollowsFabric ? undefined : '#6d5145', insertFollowsFabric || (insertFabric && !insertLeather) ? .95 : .7);
 useSurfaceFinish(armrestCover, armrest?.leather ?? fabric, undefined, armrest?.leather || leatherOnly ? .7 : .95);
 useSurfaceFinish(armrestCeramic, armrest?.ceramic, '#ccc1ad', .30);

 useEffect(() => {
  if (!tableFinish) return;
  for (const material of tabletop) {
   material.color.set(tableFinish.color);
   material.roughness = tableFinish.roughness ?? .58;
   material.metalness = 0;
   if (material.map) material.needsUpdate = true;
   material.map = null;
  }
  invalidate();
  if (!tableFinish.image) return;
  let active = true;
  loadCaliaWoodTexture(tableFinish.image).then(texture => {
   if (!active) return;
   for (const material of tabletop) {
    material.color.set('#ffffff');
    material.map = texture;
    material.needsUpdate = true;
   }
   invalidate();
  }).catch(() => { /* Keep the preview color while the sample is unavailable. */ });
  return () => { active = false; };
 }, [tableFinish, tabletop, invalidate]);

 const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
 const swivelingSeat = useMemo(() => swivelPivot ? object.getObjectByName(swivelPivot) : undefined, [object, swivelPivot]);
 useEffect(() => {
  if (swivelingSeat && swivelAngle !== undefined) invalidate();
 }, [swivelingSeat, swivelAngle, invalidate]);
 useEffect(() => () => {
  for (const rest of movingParts) window.clearTimeout(rest.clickTimer);
  if (canvas.style.cursor === 'pointer' && movingParts.some(rest => rest.surfaces.some(({material}) => material.emissiveIntensity))) canvas.style.cursor = '';
 }, [movingParts, canvas]);
 const railEnd = useMemo(() => new Vector3(), []);
 const railDirection = useMemo(() => new Vector3(), []);
 const forward = useMemo(() => new Vector3(0, 0, 1), []);
 useFrame((_, delta) => {
  if (swivelingSeat && swivelAngle !== undefined && swivelingSeat.rotation.y !== swivelAngle) {
   const current = swivelingSeat.rotation.y;
   swivelingSeat.rotation.y = reducedMotion.matches || Math.abs(current - swivelAngle) < .002
    ? swivelAngle : MathUtils.damp(current, swivelAngle, 9, delta);
   if (swivelingSeat.rotation.y !== swivelAngle) invalidate();
  }
  for (const backrest of movingParts) {
   const target = backrest.open ? 1 : 0;
   if (target === backrest.progress) continue;
   const step = reducedMotion.matches ? 1 : Math.min(delta, .05) / .54;
   backrest.progress += MathUtils.clamp(target - backrest.progress, -step, step);
   const eased = MathUtils.smoothstep(backrest.progress, 0, 1);
   if ('bend' in backrest) {
    // Blend between successive bent poses to follow the hinge arc during the motion.
    for (const weights of backrest.bend) {
     const pose = eased * weights.length;
     for (let i = 0; i < weights.length; i++) weights[i] = Math.max(0, 1 - Math.abs(pose - i - 1));
    }
    invalidate();
    continue;
   }
   if ('morph' in backrest) {
    backrest.morph[0] = eased;
    invalidate();
    continue;
   }
   const travel = backrest.travel * eased;
   backrest.pivot.position.x = backrest.initialX - travel * backrest.slideAxis.x;
   backrest.pivot.position.z = backrest.initialDepth - travel * backrest.slideAxis.z;
   backrest.pivot.quaternion.setFromAxisAngle(backrest.tiltAxis, -MathUtils.degToRad(backrest.tilt) * eased);
   for (const guide of backrest.sideGuides) guide.visible = eased > .08;
   for (const {rail, frontPoint, guideAxis, bracketRun, anchor} of backrest.rails) {
    if (anchor) {
     railEnd.copy(anchor).applyQuaternion(backrest.pivot.quaternion).add(backrest.pivot.position);
    } else {
     const run = bracketRun - travel * backrest.slideAxis.dot(guideAxis);
     railEnd.copy(frontPoint).addScaledVector(guideAxis, run);
     railEnd.y = backrest.pivot.position.y + .009;
    }
    rail.position.copy(frontPoint).lerp(railEnd, .5);
    railDirection.subVectors(frontPoint, railEnd);
    rail.scale.z = railDirection.length();
    rail.quaternion.setFromUnitVectors(forward, railDirection.normalize());
    rail.visible = eased > .08;
   }
   invalidate();
  }
 });

 useSupportFinish(base, support, metal);
 useSupportFinish(casting, castSupport, castSupport?.metal);

 if (petals) return <PetalModel object={object} surfaces={petalSurfaces} petals={petals}/>;
 if (!movingParts.length) return <primitive object={object} dispose={null}/>;
 const movingPartAt = (event: ThreeEvent<MouseEvent>) => movingParts.find(part =>
  part.surfaces.some(({mesh}) => mesh === event.intersections[0]?.object));
 function showMovingPart(hovered?: (typeof movingParts)[number]) {
  if (hovered) canvas.style.cursor = 'pointer';
  else if (canvas.style.cursor === 'pointer') canvas.style.cursor = '';
  for (const rest of movingParts) {
   const intensity = rest === hovered ? .27 : 0;
   for (const {material} of rest.surfaces) {
    if (material.emissiveIntensity === intensity) continue;
    material.emissive.copy(selectionColor);
    material.emissiveIntensity = intensity;
    invalidate();
   }
  }
 }
 return <primitive object={object} dispose={null}
  onPointerMove={(event: ThreeEvent<PointerEvent>) => {
   showMovingPart(event.pointerType === 'mouse' && !event.buttons ? movingPartAt(event) : undefined);
  }}
  onPointerOut={() => showMovingPart()}
  onClick={(event: ThreeEvent<MouseEvent>) => {
   const backrest = movingPartAt(event);
   if (!backrest || event.button !== 0 || event.delta > 4) return;
   event.stopPropagation();
   window.clearTimeout(backrest.clickTimer);
   if (event.detail > 1) return;
   const toggle = () => {
    backrest.open = !backrest.open;
    invalidate();
   };
   // Only modular furniture needs time to distinguish module selection from mechanism control.
   if (selectsModuleOnDoubleClick) backrest.clickTimer = window.setTimeout(toggle, 250);
   else toggle();
  }}
  onDoubleClick={(event: ThreeEvent<MouseEvent>) => {
   window.clearTimeout(movingPartAt(event)?.clickTimer);
  }}/>;
}

function Reframe({radius, height, controls}: {radius: number; height: number; controls: CaliaOrbitRef}) {
 const camera = useThree(state => state.camera);
 const invalidate = useThree(state => state.invalidate);
 const previous = useRef(radius);
 useLayoutEffect(() => {
  const orbit = controls.current;
  if (!orbit) return;
  const offset = camera.position.clone().sub(orbit.target).multiplyScalar(radius / previous.current);
  orbit.target.set(0, height * .45, 0);
  camera.position.copy(orbit.target).add(offset);
  orbit.update();
  previous.current = radius;
  invalidate();
 }, [radius, height, camera, controls, invalidate]);
 return null;
}

type SceneProps = {
 parts: SaloniPart[];
 dimensions: [number, number, number];
 fabric?: SaloniSample;
 pipingFabric?: SaloniSample;
 insertFabric?: SaloniSample;
 insertLeather?: boolean;
 support?: SaloniSupportAppearance;
 castSupport?: SaloniSupportAppearance & {metal?: boolean};
 metal?: boolean;
 onReady: (id: string) => void;
 onError: (id: string) => void;
 interaction?: CaliaModularSofaInteraction;
 headboardInteraction?: SaloniHeadboardInteraction;
 bedNightstandInteraction?: {
  selected?: string;
  onSelect: (side: BedNightstandSide) => void;
  onDeselect: () => void;
  onRemove: (side: BedNightstandSide) => void;
 };
 ready: boolean;
 extensionAction?: ReactNode;
 swivelAngle?: number;
 onExtensionSettled?: (open: boolean) => void;
 onRemove: (id: string) => void;
 onEditModule: (id: string) => void;
 capture: React.RefObject<CaptureCabinet | null>;
};

function TableSideBrackets({mount}: {mount?: ModularSofaTableMount}) {
 return (['left', 'right'] as const).map(side =>
  <group key={side} name={`saloni-table-bracket-${side}`} visible={mount?.[side] ?? false}>
   {[-.115, .195].map(z =>
    <mesh key={z} position={[(side === 'left' ? -1 : 1) * (.218 - .122 * z), .023, z]} raycast={() => {}}>
     <boxGeometry args={[.063, .017, .032]}/>
     <meshStandardMaterial color="#282725" metalness={.43} roughness={.56}/>
    </mesh>,
   )}
  </group>,
 );
}

function FurnitureSelection({dimensions, riserHeight, removeLabel, compact = false, onRemove}: {
 dimensions: SaloniGeometry['dimensions'];
 riserHeight?: number;
 removeLabel: string;
 compact?: boolean;
 onRemove: () => void;
}) {
 const {t} = useFurnitureLanguage();
 const [width, height, depth] = dimensions.map(value => value / 1000);
 const totalHeight = height + (riserHeight ?? 0) / 1000;
 const border = useMemo(() => new BoxGeometry(width + .008, totalHeight + .014, depth + .02), [depth, totalHeight, width]);
 useEffect(() => () => border.dispose(), [border]);
 return <>
  <Edges name="saloni-furniture-selection" geometry={border} position={[0, totalHeight / 2, 0]}
   color="#94142f" lineWidth={2} raycast={() => {}}/>
  <Html center wrapperClass="rd-calia-modular-upholstery-overlay"
   position={[0, height * .82, depth / 2 + .01]} zIndexRange={[15, 10]}>
   <div className="rd-calia-modular-controls" onPointerDown={event => event.stopPropagation()}>
    <button type="button" className={`rd-calia-modular-remove rd-saloni-headboard-remove${compact ? ' rd-saloni-nightstand-remove' : ''}`}
     aria-label={t(removeLabel)} title={t(removeLabel)}
     onClick={event => {event.stopPropagation(); onRemove();}}>×</button>
   </div>
  </Html>
 </>;
}

function Contents({parts, fabric, pipingFabric, insertFabric, insertLeather, support, metal, castSupport, interaction, headboardInteraction, bedNightstandInteraction, ready, onReady, onError, onRemove, onEditModule, onExtensionSettled, swivelAngle, controls}: SceneProps & {controls: CaliaOrbitRef}) {
 const {t} = useFurnitureLanguage();
 const [moving, setMoving] = useState(false);
 const [root, setRoot] = useState<Group | null>(null);
 const modular = !!interaction;
 const materials = useMemo(() => ready && modular && root ? root.children.map(group => {
  const surfaces: MeshStandardMaterial[] = [];
  group.traverse(node => {
   if (!(node instanceof Mesh)) return;
   for (const material of [node.material].flat()) {
    if (material instanceof MeshStandardMaterial && (material.name === 'saloni-upholstery' || material.name === 'saloni-piping' ||
     material.name === 'saloni-table-finish' || material.name.startsWith('saloni-armrest-'))) surfaces.push(material);
   }
  });
  return surfaces;
 }) : [], [root, ready, parts, modular]);
 return <>
  <group ref={setRoot}>
   {parts.map(({id, petals, geometry, offset, rotationY, fabric: moduleFabric, tableFinish, fixedWoodFinish, armrest, nightstandFinishes, diningFinishes, bedNightstand, leatherOnly, tableMount, tableBrackets, elevation, scale}) => <group key={id} name={id} position={[offset[0], tableMount?.elevation ?? elevation ?? 0, offset[1]]} scale={scale} rotation-y={MathUtils.degToRad(rotationY)}
    onClick={bedNightstandInteraction?.selected ? event => {
     if (event.button !== 0 || event.delta > 4) return;
     event.stopPropagation();
     if (bedNightstandInteraction.selected !== id) bedNightstandInteraction.onDeselect();
    } : undefined}
    onDoubleClick={bedNightstand && bedNightstandInteraction ? event => {
     if (event.button !== 0 || event.delta > 4) return;
     event.stopPropagation();
     bedNightstandInteraction.onSelect(bedNightstand);
    } : undefined}>
    <ModelError onError={() => onError(id)}>
     <Suspense fallback={null}>
      <Furniture file={geometry.file} petals={petals} id={id} tableFinish={tableFinish ?? fixedWoodFinish} armrest={armrest} surfaceFinishes={diningFinishes ?? nightstandFinishes} diningTop={diningFinishes?.top}
       extensionOpen={geometry.extensionOpen} onExtensionSettled={onExtensionSettled}
       swivelPivot={geometry.swivelPivot} swivelAngle={swivelAngle} fabric={moduleFabric ?? (leatherOnly ? undefined : fabric)} leatherOnly={leatherOnly} insertFabric={insertFabric} backrestMotion={geometry.backrestMotion} armrestTravel={geometry.armrestTravel} selectsModuleOnDoubleClick={modular}
       pipingFabric={pipingFabric} leatherPiping={geometry.piping === 'leather'} insertLeather={insertLeather} insertFollowsFabric={geometry.bolsterUpholstery || !!geometry.poufPatchworkArticle}
       support={fixedWoodFinish || (tableFinish && !geometry.supports) ? undefined : support} metal={metal} castSupport={castSupport} onReady={onReady}/>
     </Suspense>
    </ModelError>
    {tableMount && tableBrackets && <TableSideBrackets mount={tableMount}/>}
    {!moving && headboardInteraction?.selected === id && headboardInteraction.panels.some(panel => panel.id === id) &&
     <FurnitureSelection dimensions={geometry.dimensions} riserHeight={headboardInteraction.attachments?.get(id)?.geometry.dimensions[1]} removeLabel="Удалить панель"
      onRemove={() => headboardInteraction.onRemove(id)}/>}
    {!moving && bedNightstand && bedNightstandInteraction?.selected === id &&
     <FurnitureSelection dimensions={geometry.dimensions} removeLabel="Удалить тумбу" compact
      onRemove={() => bedNightstandInteraction.onRemove(bedNightstand)}/>}
    {!moving && interaction?.selected === id && <Html center wrapperClass="rd-calia-modular-upholstery-overlay"
     position={[0, geometry.dimensions[1] / 1000 + .12, 0]} zIndexRange={[15, 10]}>
     <div className="rd-calia-modular-controls" data-calia-modular-controls onPointerDown={event => event.stopPropagation()}>
      {!fixedWoodFinish && !geometry.id.startsWith('gio-bubba-sofa-13-4-arm-') && <button type="button" className="rd-calia-modular-upholstery" onClick={() => onEditModule(id)}>
       {t(tableFinish ? 'Изменить отделку' : moduleFabric || geometry.id.startsWith('gio-multilove-') || geometry.id.startsWith('gio-i-girovaghi-') ? 'Изменить обивку' : 'Добавить обивку')}
      </button>}
      <button type="button" className="rd-calia-modular-remove" aria-label={t('Удалить модуль')} onClick={() => onRemove(id)}>×</button>
     </div>
    </Html>}
   </group>)}
  </group>
  {ready && root && interaction && <CaliaModularSofaDrag object={root} materials={materials} interaction={interaction}
   controls={controls} seatGlow={selectionColor} onMoving={setMoving}/>}
  {root && headboardInteraction && <SaloniHeadboardDrag root={root} interaction={headboardInteraction}
   controls={controls} onMoving={setMoving}/>}

 </>;
}

export function SaloniScene(props: SceneProps) {
 const [width, height, depth] = props.dimensions.map(value => value / 1000);
 const anfibio = props.parts.some(part => part.geometry.file.includes('gio-anfibio-'));
 const radius = Math.max(width, height, depth) * (anfibio ? .86 : 1);
 const target = height * .47;
 const controls: CaliaOrbitRef = useRef(null);
 const setControls = useCallback((orbit: CaliaOrbitRef['current']) => { controls.current = orbit; }, [controls]);
 const [initialCamera] = useState(() => {
  const frontal = props.parts.some(part => part.geometry.file.includes('gio-anemone-'));
  const position: [number, number, number] = frontal
   ? [0, target + radius * .21, radius * 1.87]
   : [radius * 1.04, target + radius * .68, radius * 1.84];
  return {fov: 36, position};
 });
 return <Canvas camera={initialCamera} dpr={[1, 1.5]} frameloop="demand" fallback={<p>Для просмотра 3D требуется WebGL.</p>}
  onPointerMissed={props.bedNightstandInteraction?.selected ? event => {
   if (event.button === 0) props.bedNightstandInteraction?.onDeselect();
  } : undefined}>
   <hemisphereLight args={['#ffffff', '#c9b99f', 1.9]}/>
   <directionalLight position={[3, 5, 4]} intensity={2}/>
   <directionalLight position={[-3, 2, -2]} intensity={.65}/>
   <Contents {...props} controls={controls}/>
   {props.extensionAction && <Html center position={[0, height + (anfibio ? .54 : .21), 0]}>{props.extensionAction}</Html>}
   {props.ready && <ContactShadows key={props.parts.map(part => part.id).join('|')} position={[0, -.005, 0]}
    opacity={.28} scale={radius + 2} far={.6} blur={2.7} frames={anfibio ? Infinity : 1}/>}
   <OrbitControls ref={setControls} makeDefault minDistance={radius * .6}
    maxDistance={radius * 6} enablePan={false} maxPolarAngle={Math.PI * .5}/>
   <CabinetPhoto capture={props.capture} onReady={photoMounted}/>
   <Reframe radius={radius} height={height} controls={controls}/>
 </Canvas>;
}
