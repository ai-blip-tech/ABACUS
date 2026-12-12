type Guide = {
 rear: readonly [number, number];
 front: readonly [number, number];
 height: number;
 width: number;
 anchorHeight?: number;
};

function guide(rearX: number, rearZ: number, frontX: number, frontZ: number, height = .383, width = .008): Guide {
 return {rear: [rearX, rearZ], front: [frontX, frontZ], height, width};
}

function panameraMount(rearX: number, rearZ: number, frontX: number, frontZ: number): Guide {
 return {...guide(rearX, rearZ, frontX, frontZ, .355, .016), anchorHeight: .45};
}

function panameraPair(leftX: number, rightX: number, depthOffset = 0): readonly Guide[] {
 return [leftX, rightX].map(x => panameraMount(x, -.307 + depthOffset, x, -.23 + depthOffset));
}

function marseilleBackrestPairs(centers: readonly number[]): readonly Guide[] {
 return centers.flatMap(center => [-.15, .15].map(offset => {
  const x = center + offset;
  return {...guide(x, -.373, x, -.257, .411, .014), anchorHeight: .454};
 }));
}

function moroccoPair(leftX: number, rightX: number, depthOffset = 0): readonly Guide[] {
 return [leftX, rightX].map(x => ({...guide(x, -.365 + depthOffset, x, -.337 + depthOffset, .397), anchorHeight: .45}));
}

const panameraFolder = 'panamera-comfort-modular-sofa-factory-sections/';
const moroccoFolder = 'morocco-modular-sofa-factory-modules/';

const root = '/saloni-configurator/models/';
// Centerlines measured from the original channels in the seat meshes, in GLB meters.
const channels: Record<string, readonly Guide[]> = {
 'bon-bon-expanded/1-dss.glb': [guide(-.247, -.578, -.289, -.328), guide(.110, -.494, .034, -.230)],
 'bon-bon-expanded/2-dss.glb': [guide(-.110, -.494, -.034, -.230), guide(.247, -.578, .289, -.328)],
 'bon-bon-expanded/3-dss.glb': [guide(-.201, -.490, -.176, -.234), guide(.201, -.490, .175, -.234)],
 'bon-bon-expanded/4-dss.glb': [guide(-.234, -.491, -.204, -.235), guide(.230, -.491, .197, -.235)],
 'bon-bon-modules/2-dss.glb': [guide(-.178, -.550, -.240, -.292), guide(.111, -.456, .006, -.184)],
 'bon-bon-modules/3-dss.glb': [guide(-.111, -.456, -.006, -.184), guide(.178, -.550, .240, -.292)],
 'bon-bon-linea-sections/100000007156.glb': [
  guide(-.172, -.737, -.168, -.570, .35), guide(.173, -.737, .169, -.570, .35),
 ],
 'bon-bon-linea-sections/100000007158.glb': [
  guide(-.186, -.480, -.186, -.313, .35), guide(.160, -.480, .160, -.313, .35),
 ],
 'bon-bon-linea-sections/100000007160.glb': [
  guide(-.698, -.480, -.698, -.313, .35), guide(-.352, -.480, -.352, -.313, .35),
  guide(1.046, -.168, .880, -.166, .35), guide(1.046, .179, .880, .177, .35),
 ],
 'bon-bon-linea-sections/100000007161.glb': [
  guide(.352, -.480, .352, -.313, .35), guide(.698, -.480, .698, -.313, .35),
  guide(-1.046, -.168, -.880, -.166, .35), guide(-1.046, .179, -.880, .177, .35),
 ],
 'bon-bon-linea-sections/100000007164.glb': [
  guide(.041, -.480, .041, -.313, .35), guide(.387, -.480, .387, -.313, .35),
 ],
 'bon-bon-linea-sections/100000007165.glb': [
  guide(-.387, -.480, -.387, -.313, .35), guide(-.041, -.480, -.041, -.313, .35),
 ],
 'bon-bon-linea-modular-sofa/1-dss.glb': [
  guide(-.808, -.456, -.793, -.292, .348), guide(-.463, -.488, -.449, -.324, .348),
  guide(.463, -.488, .449, -.324, .348), guide(.808, -.456, .793, -.292, .348),
 ],
 'bon-bon-linea-modular-sofa/2-dss.glb': [
  guide(-.703, -.480, -.703, -.310, .35), guide(-.357, -.480, -.357, -.316, .35),
  guide(.357, -.480, .357, -.316, .35), guide(.703, -.480, .703, -.310, .35),
 ],
 'cavalli-modular-sofa-factory-sections/6-dss.glb': [
  guide(-.134, -.493, -.134, -.349, .385), guide(.135, -.493, .135, -.349, .385),
 ],
 'cavalli-modular-sofa-factory-sections/16-dss.glb': [
  guide(-.024, -.407, -.024, -.258, .391), guide(.245, -.407, .245, -.258, .391),
 ],
 'cavalli-modular-sofa-factory-sections/20-dss.glb': [
  guide(-.245, -.407, -.245, -.258, .393), guide(.024, -.407, .024, -.258, .393),
 ],
 'gallardo-modular-sofa-factory-sections/5-dss.glb': [
  guide(-.032, -.614, -.032, -.363, .397, .004),
  guide(.2645, -.614, .2645, -.363, .397, .004),
 ],
 'gallardo-modular-sofa-factory-sections/7-dss.glb': [
  guide(-.2645, -.614, -.2645, -.363, .397, .004),
  guide(.032, -.614, .032, -.363, .397, .004),
 ],
 'gallardo-modular-sofa-factory-sections/9-dss.glb': [
  guide(-.148, -.621, -.148, -.370, .397, .004),
  guide(.148, -.621, .148, -.370, .397, .004),
 ],
 [moroccoFolder + '1-dss.glb']: moroccoPair(-.266, .030, -.394),
 [moroccoFolder + '2-dss.glb']: moroccoPair(-.029, .268, -.394),
 [moroccoFolder + '3-dss.glb']: moroccoPair(-.032, .264),
 [moroccoFolder + '4-dss.glb']: moroccoPair(-.264, .033),
 [moroccoFolder + '6-dss.glb']: moroccoPair(-.025, .272, .107),
 [moroccoFolder + '7-dss.glb']: moroccoPair(-.271, .026, .107),
 [moroccoFolder + '8-dss.glb']: moroccoPair(-.148, .149, .107),
 [moroccoFolder + '9-dss.glb']: moroccoPair(-.148, .149),
 // Brackets fitted inside the Marseille seat and backrest profiles.
 'marseille-blaze-modular-sofa/1-dss.glb': marseilleBackrestPairs([-.787, -.001, .787]),
 'marseille-blaze-modular-sofa/2-dss.glb': marseilleBackrestPairs([-.704, -.006, .694]),
 // Panamera's source has no brackets. Fit both ends to the seat and the upholstered backrest.
 [panameraFolder + '1-dss.glb']: panameraPair(-.156, .170),
 [panameraFolder + '2-dss.glb']: panameraPair(-.042, .284),
 [panameraFolder + '3-dss.glb']: panameraPair(-.170, .156),
 [panameraFolder + '4-dss.glb']: panameraPair(-.284, .042),
 [panameraFolder + '6-dss.glb']: panameraPair(-.088, .238),
 [panameraFolder + '8-dss.glb']: panameraPair(-.238, .088),
 [panameraFolder + '9-dss.glb']: panameraPair(-.147, .179, -.233),
 [panameraFolder + '10-dss.glb']: panameraPair(-.163, .163),
 [panameraFolder + '11-dss.glb']: panameraPair(-.179, .147, -.233),
 [panameraFolder + '12-dss.glb']: [
  panameraMount(0, -.310, -.075, -.235), panameraMount(.306, -.015, .231, .060),
 ],
 [panameraFolder + 'ceramic-left.glb']: panameraPair(-.088, .238),
 [panameraFolder + 'ceramic-right.glb']: panameraPair(-.238, .088),
};

export function saloniBackrestGuides(file: string): readonly Guide[] {
 return channels[file.slice(root.length)] ?? [];
}
