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
export const completeStaticRoots = [
  "calia-configurator", "saloni-configurator", "catalog-brand-photos", "brands", "materials", "catalog-brands",
];
export const completePlannerRoots = ["model-previews", "tables", "models", "cabinets", "wall-panels"];
const contentTypes = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".glb": "model/gltf-binary",
  ".3ds": "application/octet-stream",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".gif": "image/gif",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".obj": "application/octet-stream",
  ".mtl": "application/octet-stream",
  ".fbx": "application/octet-stream",
  ".stl": "model/stl",
  ".dds": "image/vnd-ms.dds",
  ".hdr": "image/vnd.radiance",
  ".exr": "image/x-exr",
  ".ktx": "image/ktx",
  ".ktx2": "image/ktx2",
  ".tga": "image/x-tga",
};
export const stagingAssetExtension = "webp|png|jpg|jpeg|glb|3ds|pdf|svg|avif|bmp|gif|gltf|bin|obj|mtl|fbx|stl|dds|hdr|exr|ktx|ktx2|tga";

export function stagingMediaType(path) {
  const match = path.match(/\.[a-z\d]+$/i);
  if (!match || !Object.hasOwn(contentTypes, match[0].toLowerCase())) return null;
  if (path.split("/").some(part => !part || part.startsWith(".") || /[\\\u0000-\u001f]/u.test(part))) return null;
  return contentTypes[match[0].toLowerCase()];
}

export function stagingAssetType(path) {
  const contentType = stagingMediaType(path);
  if (!contentType) return null;
  if (process.env.ROOM_DESIGN_STAGE_COMPLETE_MEDIA === "1") {
    const roots = [...completeStaticRoots, ...completePlannerRoots.map(root => "planner/" + root)];
    if (roots.some(root => path.startsWith(root + "/"))) return contentType;
  }
  const roots = process.env.ROOM_DESIGN_STAGE_FACTORY_BULK === "1"
    ? [...stagingAssetRoots, ...bulkCatalogRoots, ...bulkPlannerRoots.map(root => "planner/" + root)]
    : stagingAssetRoots;
  return roots.some(root => path.startsWith(root + "/")) ? contentType : null;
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
