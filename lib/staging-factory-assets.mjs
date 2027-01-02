import { S3Client } from "@aws-sdk/client-s3";

export const stagingAssetRoots = [
  "calia-configurator",
  "saloni-configurator",
  "brands/saloni",
  "catalog-brand-photos/calia-italia",
];
export const bulkCatalogRoots = [
  "101-copenhagen", "a-emotional-light", "a-n-d", "acf", "aiardini", "album", "and-costa",
  "andtradition", "anna-lari", "arizzi", "artemide", "bm-home", "cattelan-italia", "flos",
  "fuga", "laudarte", "leve-home", "lumen-center", "mobliberica", "seyvaa-paris", "united-alabaster",
  "vibia", "wendelbo",
].map(brand => "catalog-brand-photos/" + brand).concat("brands/naturedesign");
export const bulkPlannerRoots = ["model-previews", "tables"];
export const stagingAssetPrefix = "staging-benchmark/factories-v1/assets/";
const contentTypes = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".glb": "model/gltf-binary",
  ".3ds": "application/octet-stream",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
};
export const stagingAssetExtension = "webp|png|jpg|jpeg|glb|3ds|pdf|svg";

export function stagingAssetType(path) {
  const match = path.match(/\.[a-z\d]+$/);
  if (!match || !Object.hasOwn(contentTypes, match[0])) return null;
  if (path.split("/").some(part => !part || part.startsWith(".") || /[\\\u0000-\u001f]/u.test(part))) return null;
  const roots = process.env.ROOM_DESIGN_STAGE_FACTORY_BULK === "1"
    ? [...stagingAssetRoots, ...bulkCatalogRoots, ...bulkPlannerRoots.map(root => "planner/" + root)]
    : stagingAssetRoots;
  return roots.some(root => path.startsWith(root + "/")) ? contentTypes[match[0]] : null;
}

export function stagingAssetStorage() {
  const bucket = process.env.ROOM_DESIGN_STAGE_S3_BUCKET;
  const accessKeyId = process.env.ROOM_DESIGN_STAGE_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.ROOM_DESIGN_STAGE_S3_SECRET_ACCESS_KEY;
  if (!bucket || !accessKeyId || !secretAccessKey) throw new Error("Staging S3 requires its dedicated credentials");
  return { bucket, client: new S3Client({
    endpoint: "https://s3.twcstorage.ru",
    region: "ru-1",
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    maxAttempts: 2,
    credentials: { accessKeyId, secretAccessKey },
  }) };
}
