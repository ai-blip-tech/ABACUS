import { createHash } from "node:crypto";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const prefix = "production/giovannetti";
let storage: { client: S3Client; bucket: string } | undefined;

export function giovannettiS3Enabled() {
  return Boolean(process.env.ROOM_DESIGN_GIOVANNETTI_S3_BUCKET &&
    process.env.ROOM_DESIGN_GIOVANNETTI_S3_ACCESS_KEY_ID && process.env.ROOM_DESIGN_GIOVANNETTI_S3_SECRET_ACCESS_KEY);
}

function giovannettiS3() {
  if (!giovannettiS3Enabled()) throw new Error("S3 Giovannetti не настроен.");
  return storage ??= {
    bucket: process.env.ROOM_DESIGN_GIOVANNETTI_S3_BUCKET!,
    client: new S3Client({
      endpoint: "https://s3.twcstorage.ru", region: "ru-1", forcePathStyle: true,
      maxAttempts: 2, requestChecksumCalculation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: process.env.ROOM_DESIGN_GIOVANNETTI_S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.ROOM_DESIGN_GIOVANNETTI_S3_SECRET_ACCESS_KEY!,
      },
    }),
  };
}

export async function giovannettiAssetFromS3(path: string, contentType: string, method: "GET" | "HEAD") {
  const { client, bucket } = giovannettiS3();
  const params = { Bucket: bucket, Key: `${prefix}/assets/${path}` };
  const signal = { abortSignal: AbortSignal.timeout(45000) };
  const object = method === "HEAD"
    ? await client.send(new HeadObjectCommand(params), signal)
    : await client.send(new GetObjectCommand(params), signal);
  const body = "Body" in object ? object.Body?.transformToWebStream() as ReadableStream<Uint8Array> : null;
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      ...(object.ContentLength !== undefined ? { "Content-Length": String(object.ContentLength) } : {}),
      ...(object.ETag ? { ETag: object.ETag } : {}),
      "Cache-Control": "public, max-age=3600",
      "X-Room-Design-Asset-Source": "s3-petersburg",
    },
  });
}

function renderKey(outputKey: string) {
  return `${prefix}/renders/${createHash("sha256").update(outputKey).digest("hex")}`;
}

export async function saveGiovannettiRender(outputKey: string, bytes: Uint8Array, contentType: string) {
  const { client, bucket } = giovannettiS3();
  const params = { Bucket: bucket, Key: renderKey(outputKey) };
  const digest = createHash("sha256").update(bytes).digest("hex");
  await client.send(new PutObjectCommand({
    ...params, Body: bytes, ContentType: contentType, Metadata: { sha256: digest },
  }), { abortSignal: AbortSignal.timeout(20000) });
  const verified = await client.send(new HeadObjectCommand(params), { abortSignal: AbortSignal.timeout(10000) });
  if (verified.ContentLength !== bytes.byteLength || verified.Metadata?.sha256 !== digest) {
    throw new Error("Не удалось подтвердить запись рендера в S3.");
  }
}

export async function readGiovannettiRender(outputKey: string) {
  const { client, bucket } = giovannettiS3();
  const result = await client.send(new GetObjectCommand({
    Bucket: bucket, Key: renderKey(outputKey),
  }), { abortSignal: AbortSignal.timeout(12000) });
  const bytes = await result.Body?.transformToByteArray();
  if (!bytes?.length || createHash("sha256").update(bytes).digest("hex") !== result.Metadata?.sha256) {
    throw new Error("Контрольная сумма рендера в S3 не совпала.");
  }
  return bytes;
}
