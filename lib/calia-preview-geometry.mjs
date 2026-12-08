const firstModels = {
  'art-nouveau': 'sofas/art-nouveau-240.3ds',
  matheola: 'sofas/matheola-scene2.3ds',
  'romeo-relax': 'sofas/romeo-relax-scene.3ds',
};

const pilotAssets = new Set([
  ...Object.values(firstModels),
  'sofas/art-nouveau-300.3ds',
  'sofas/art-nouveau-354.3ds',
]);

export function caliaPreviewGeometryUrl(file) {
  if (!pilotAssets.has(file)) return undefined;
  return '/calia-configurator/preview3d/' + file.slice('sofas/'.length, -'.3ds'.length) + '.glb';
}

export function caliaFirstPreviewGeometryUrl(model) {
  return Object.hasOwn(firstModels, model) ? caliaPreviewGeometryUrl(firstModels[model]) : undefined;
}
