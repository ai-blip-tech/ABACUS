import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { stagingAssetPrefix, stagingAssetStorage, stagingMediaType } from "../lib/staging-factory-assets.mjs";

if (process.env.ROOM_DESIGN_STAGE_COMPLETE_MEDIA !== "1") throw new Error("Stage only");
const directory = resolve(process.argv[2]);
const manifest = JSON.parse(await readFile(resolve(directory, "deployed-configurator-inventory.json"), "utf8"));
const { bucket, client } = stagingAssetStorage();

const objects = new Set();
let continuation;
do {
  const list = await client.send(new ListObjectsV2Command({
    Bucket: bucket, Prefix: stagingAssetPrefix, ContinuationToken: continuation,
  }), { abortSignal: AbortSignal.timeout(30_000) });
  for (const entry of list.Contents ?? []) objects.add(entry.Key);
  continuation = list.IsTruncated ? list.NextContinuationToken : undefined;
} while (continuation);

async function upload(key, bytes, sha256, type) {
  const input = { Bucket: bucket, Key: stagingAssetPrefix + key };
  const head = () => client.send(new HeadObjectCommand(input), { abortSignal: AbortSignal.timeout(25_000) });
  const existing = objects.has(input.Key) ? await head() : null;
  if (existing?.Metadata?.sha256 === sha256 && existing.ContentLength === bytes.length) return input.Key;
  if (existing) input.Key = stagingAssetPrefix + "revisions/" + manifest.head + "/" + key;
  await client.send(new PutObjectCommand({
    ...input, Body: bytes, ContentType: type, Metadata: { sha256 },
  }), { abortSignal: AbortSignal.timeout(180_000) });
  const result = await head();
  if (result.ContentLength !== bytes.length || result.Metadata?.sha256 !== sha256) {
    throw new Error("Remote object differs from the deployment asset: " + key);
  }
  return input.Key;
}

async function copy(group, item) {
  const key = group + "/" + item.path;
  const file = resolve(directory, key);
  if (!file.startsWith(directory + sep)) throw new Error("Invalid asset path");
  const contentType = stagingMediaType(key) ?? (key.endsWith(".json") ? "application/json" : null);
  if (!contentType) throw new Error("Unexpected file type: " + key);
  const bytes = await readFile(file);
  if (bytes.length !== item.bytes) throw new Error("Source changed during snapshot: " + key);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  for (let attempt = 0; ; attempt++) {
    try {
      const stored = await upload(key, bytes, sha256, contentType);
      return { path: key, key: stored, bytes: bytes.length, sha256 };
    } catch (error) {
      const status = error.$metadata?.httpStatusCode;
      if (attempt === 3 || !(error.name === "AbortError" || error.$retryable || status === 429 || status >= 500)) {
        throw new Error("S3 copy failed for " + key, { cause: error });
      }
      await delay((attempt + 1) * 1000);
    }
  }
}

const entries = Object.entries(manifest.groups).flatMap(([group, files]) => files.map(file => [group, file]));
const files = [];
for (let offset = 0; offset < entries.length; offset += 28) {
  files.push(...await Promise.all(entries.slice(offset, offset + 28).map(([group, item]) => copy(group, item))));
  if (files.length % 280 === 0 || files.length === entries.length) console.log(`Verified ${files.length}/${entries.length}`);
}
await writeFile(process.argv[3], JSON.stringify({ ...manifest, groups: Object.keys(manifest.groups), files }, null, 2) + "\n");
