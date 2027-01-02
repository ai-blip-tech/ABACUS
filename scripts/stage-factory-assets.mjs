import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { bulkCatalogRoots, bulkPlannerRoots, stagingAssetPrefix, stagingAssetRoots, stagingAssetStorage, stagingAssetType } from "../lib/staging-factory-assets.mjs";

if (process.env.ROOM_DESIGN_STAGE_FACTORY_ASSETS !== "1") throw new Error("Stage only");
const { bucket, client } = stagingAssetStorage();
const bulk = process.env.ROOM_DESIGN_STAGE_FACTORY_BULK === "1";
const publicRoots = bulk ? bulkCatalogRoots : stagingAssetRoots;
const scope = publicRoots.map(root => "public/" + root);
if (bulk) scope.push(...bulkPlannerRoots.map(root => "room-design-planner/public/" + root));
const keyFor = file => file.startsWith("public/") ? file.slice(7)
  : "planner/" + file.slice("room-design-planner/public/".length);
const shard = Number(process.env.ROOM_DESIGN_STAGE_SHARD || 0);
const shards = Number(process.env.ROOM_DESIGN_STAGE_SHARDS || 1);
if (!Number.isInteger(shard) || !Number.isInteger(shards) || shard < 0 || shard >= shards) throw new Error("Invalid asset shard");
const paths = execFileSync("git", ["ls-files", "-z", "--", ...scope], {
  encoding: "utf8",
}).split("\0").filter(file => file && stagingAssetType(keyFor(file))).filter((_, index) => index % shards === shard);
if (!paths.length) throw new Error("Empty factory asset list");

const existingKeys = new Set();
if (bulk) {
  let token;
  do {
    const listing = await client.send(new ListObjectsV2Command({
      Bucket: bucket, Prefix: stagingAssetPrefix, ContinuationToken: token,
    }), { abortSignal: AbortSignal.timeout(30_000) });
    for (const object of listing.Contents ?? []) existingKeys.add(object.Key);
    token = listing.IsTruncated ? listing.NextContinuationToken : undefined;
  } while (token);
}

async function copy(file) {
  const body = await readFile(file);
  const path = keyFor(file);
  const sha256 = createHash("sha256").update(body).digest("hex");
  const object = { Bucket: bucket, Key: stagingAssetPrefix + path };
  const head = () => client.send(new HeadObjectCommand(object), { abortSignal: AbortSignal.timeout(20_000) });
  const existing = bulk && !existingKeys.has(object.Key) ? null : await head().catch(error => {
    if (error.$metadata?.httpStatusCode === 404) return null;
    throw error;
  });
  if (!existing) await client.send(new PutObjectCommand({
    ...object, Body: body, ContentType: stagingAssetType(path), Metadata: { sha256 },
  }), { abortSignal: AbortSignal.timeout(180_000) });
  const remote = existing ?? await head();
  if (remote.ContentLength !== body.length || remote.Metadata?.sha256 !== sha256) {
    throw new Error(`Object verification failed: ${path}`);
  }
  return { path, bytes: body.length, sha256 };
}

async function copyWithRetry(file) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await copy(file);
    } catch (error) {
      const status = error.$metadata?.httpStatusCode;
      const retryable = error.name === "AbortError" || error.$retryable || status === 429 || status >= 500;
      if (!retryable || attempt === 2) throw new Error(`Staging upload failed for ${file}: ${error.name}`, { cause: error });
      console.log(`Retrying staging upload for ${file}: ${error.name}`);
      await delay(1000 * (attempt + 1));
    }
  }
}

const files = [];
for (let index = 0; index < paths.length; index += 16) {
  for (const file of await Promise.all(paths.slice(index, index + 16).map(copyWithRetry))) files.push(file);
  if (files.length % 256 === 0 || files.length === paths.length) console.log(`Verified ${files.length}/${paths.length}`);
}
await writeFile(process.argv[2], JSON.stringify({ prefix: stagingAssetPrefix, files }, null, 2) + "\n");
console.log(JSON.stringify([...publicRoots, ...(bulk ? bulkPlannerRoots.map(root => "planner/" + root) : [])].filter(root => files.some(file => file.path.startsWith(root + "/"))).map(root => ({
  root,
  files: files.filter(file => file.path.startsWith(root + "/")).length,
  bytes: files.filter(file => file.path.startsWith(root + "/")).reduce((total, file) => total + file.bytes, 0),
}))));
