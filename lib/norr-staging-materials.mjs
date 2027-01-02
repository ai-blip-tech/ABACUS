export const norrMaterialPrefix = "staging-benchmark/norr-materials-v1/";
export const norrStaticMaterialPattern = /^(?:cabinets\/(?:glass|metal)\/[A-Za-z0-9_-]+\.webp|wall-panels\/Wood[0-9]+_1K-JPG_(?:Color|NormalGL|Roughness)\.jpg)$/;

export function norrSupplierAssetPath(revision, filename) {
  if (!/^[a-f0-9]{64}$/.test(revision) || !/^(?:[a-f0-9]{64}\.jpg|[A-Za-z0-9_-]{1,80}\.glb)$/.test(filename)) return null;
  return `supplier/${revision}/${filename}`;
}
