export const norrMaterialPrefix = "staging-benchmark/norr-materials-v1/";
export const norrStaticMaterialPattern = /^(?:cabinets\/(?:glass|metal)\/[A-Za-z0-9_-]+\.webp|wall-panels\/Wood[0-9]+_1K-JPG_(?:Color|NormalGL|Roughness)\.jpg)$/;

export function norrSupplierTexturePath(revision, filename) {
  if (!/^[a-f0-9]{64}$/.test(revision) || !/^[a-f0-9]{64}\.jpg$/.test(filename)) return null;
  return `supplier/${revision}/${filename}`;
}
