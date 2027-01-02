import { readFile } from "node:fs/promises";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { stagingAssetPrefix, stagingAssetStorage } from "./staging-factory-assets.mjs";

let index: Promise<Map<string, string>> | undefined;
function stagingIndex() {
  const path = process.env.ROOM_DESIGN_STAGE_MEDIA_INDEX;
  return index ??= path
    ? readFile(path, "utf8").then(value => new Map(
      (JSON.parse(value).files as { path: string; key: string }[]).map(item => [item.path, item.key]),
    ))
    : Promise.resolve(new Map());
}

let storage: ReturnType<typeof stagingAssetStorage> | undefined;

export async function readCompleteStageMedia(path: string, contentType: string, cacheControl: string, head = false) {
  if (process.env.ROOM_DESIGN_STAGE_COMPLETE_MEDIA !== "1") return null;
  try {
    const { bucket, client } = storage ??= stagingAssetStorage();
    const input = { Bucket: bucket, Key: (await stagingIndex()).get(path) ?? stagingAssetPrefix + path };
    const options = { abortSignal: AbortSignal.timeout(20_000) };
    const object = head
      ? await client.send(new HeadObjectCommand(input), options)
      : await client.send(new GetObjectCommand(input), options);
    const body = "Body" in object ? object.Body?.transformToWebStream() as ReadableStream<Uint8Array> : null;
    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": cacheControl,
        ...(object.ContentLength !== undefined && { "Content-Length": String(object.ContentLength) }),
        "X-Room-Design-Asset-Source": "s3-petersburg-stage",
      },
    });
  } catch {
    return null;
  }
}
