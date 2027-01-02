import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { cabinetLibraryRoot } from "../lib/cabinet-library.mjs";
import { norrMaterialPrefix, norrStaticMaterialPattern, norrSupplierAssetPath } from "../lib/norr-staging-materials.mjs";
import { stagingAssetStorage } from "../lib/staging-factory-assets.mjs";

if (process.env.ROOM_DESIGN_STAGE_NORR_MATERIALS !== "1") throw new Error("Stage only");
const root = cabinetLibraryRoot();
const revision = (await readFile(join(root, "current"), "utf8")).trim();
if (!/^[a-f0-9]{64}$/.test(revision)) throw new Error("Invalid material library revision");
const library = JSON.parse(await readFile(join(root, revision, "manifest.json"), "utf8"));
if (library.revision !== revision || !library.textures.some(texture => texture.kind === "ceramic")) {
  throw new Error("The library has no approved tabletop ceramics");
}
const { bucket, client } = stagingAssetStorage();
const assets = new Map();

for (const { asset, kind } of library.textures) {
  const path = norrSupplierAssetPath(revision, asset);
  if (!path) throw new Error("Invalid supplier texture path");
  assets.set(path, { file: join(root, revision, asset), kind });
}

for (const { asset } of library.models) {
  const path = norrSupplierAssetPath(revision, asset);
  if (!path || !asset.endsWith(".glb")) throw new Error("Invalid supplier GLB path");
  assets.set(path, { file: join(root, revision, asset), kind: "model" });
}

for (const directory of ["cabinets/glass", "cabinets/metal", "wall-panels"]) {
  const source = join("room-design-planner/public", directory);
  for (const file of await readdir(source)) {
    const path = directory + "/" + file;
    if (norrStaticMaterialPattern.test(path)) assets.set("static/" + path, { file: join(source, file), kind: directory });
  }
}

async function copy(path, { file, kind }) {
  const content = await readFile(file);
  const sha256 = createHash("sha256").update(content).digest("hex");
  if (kind === "model" && (content.toString("ascii", 0, 4) !== "glTF" || content.readUInt32LE(8) !== content.length)) {
    throw new Error("Invalid supplier GLB");
  }
  if (path.startsWith("supplier/") && kind !== "model" && !path.endsWith(sha256 + ".jpg")) throw new Error("Supplier texture integrity error");
  const target = { Bucket: bucket, Key: norrMaterialPrefix + path };
  const existing = await client.send(new HeadObjectCommand(target), { abortSignal: AbortSignal.timeout(25_000) })
    .catch(error => { if (error.$metadata?.httpStatusCode === 404) return null; throw error; });
  if (!existing) {
    await client.send(new PutObjectCommand({
      ...target, Body: content, ContentType: kind === "model" ? "model/gltf-binary" : path.endsWith(".webp") ? "image/webp" : "image/jpeg",
      Metadata: { sha256 },
    }), { abortSignal: AbortSignal.timeout(180_000) });
  }
  const remote = await client.send(new GetObjectCommand(target), { abortSignal: AbortSignal.timeout(60_000) });
  const bytes = await remote.Body?.transformToByteArray();
  if (!bytes || createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`S3 integrity failure: ${path}`);
  return { path, kind, bytes: bytes.length, sha256 };
}

async function retry(entry) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await copy(...entry);
    } catch (error) {
      const status = error.$metadata?.httpStatusCode;
      if (attempt === 3 || !(error.name === "AbortError" || error.$retryable || status === 429 || status >= 500)) {
        throw new Error(`Failed to copy ${entry[0]}`, { cause: error });
      }
      console.log(`Retrying ${entry[0]}: ${error.name}`);
      await delay((attempt + 1) * 1000);
    }
  }
}

const files = [];
const entries = [...assets];
for (let offset = 0; offset < entries.length; offset += 6) {
  files.push(...await Promise.all(entries.slice(offset, offset + 6).map(retry)));
  if (files.length % 24 === 0) console.log(`Verified ${files.length}/${entries.length} NORR objects`);
}
await writeFile(process.argv[2], JSON.stringify({ revision, files }, null, 2) + "\n");
console.log(`Verified ${files.length} NORR objects, including ${files.filter(row => row.kind === "ceramic").length} tabletop ceramic textures and ${files.filter(row => row.kind === "model").length} 3D models`);
