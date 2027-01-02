import { readCompleteStageMedia } from "@/lib/read-complete-stage-media";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { stagingAssetPrefix, stagingAssetStorage, stagingAssetType } from "@/lib/staging-factory-assets.mjs";

export const runtime = "nodejs";
type Context = { params: Promise<{ asset: string[] }> };
let storage: ReturnType<typeof stagingAssetStorage> | undefined;

async function assetResponse(request: Request, { params }: Context) {
  if (process.env.ROOM_DESIGN_STAGE_FACTORY_ASSETS !== "1" && process.env.ROOM_DESIGN_STAGE_COMPLETE_MEDIA !== "1") return new Response(null, { status: 404 });
  const path = (await params).asset.join("/");
  const contentType = stagingAssetType(path);
  if (!contentType) return new Response(null, { status: 404 });
  const head = request.method === "HEAD";
  const headers = { "Cache-Control": "public, max-age=3600", "Content-Type": contentType, "X-Content-Type-Options": "nosniff" };
  const complete = await readCompleteStageMedia(path, contentType, headers["Cache-Control"], head);
  if (complete) return complete;
  if (process.env.ROOM_DESIGN_STAGE_FACTORY_SOURCE === "s3") {
    try {
      const { bucket, client } = storage ??= stagingAssetStorage();
      const input = { Bucket: bucket, Key: stagingAssetPrefix + path };
      const options = { abortSignal: AbortSignal.timeout(12_000) };
      const object = head
        ? await client.send(new HeadObjectCommand(input), options)
        : await client.send(new GetObjectCommand(input), options);
      const body = "Body" in object ? object.Body?.transformToWebStream() as ReadableStream<Uint8Array> : null;
      return new Response(body, { headers: {
        ...headers,
        ...(object.ContentLength !== undefined && { "Content-Length": String(object.ContentLength) }),
        "X-Room-Design-Asset-Source": "s3-petersburg-stage",
      } });
    } catch {
      // Stage keeps original files for fallback and a paired benchmark.
    }
  }
  const file = path.startsWith("planner/")
    ? join(process.cwd(), ".next/static/room-design-planner", path.slice("planner/".length))
    : join(process.cwd(), "public", path);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return new Response(null, { status: 404 });
  const body = head ? null : Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
  return new Response(body, { headers: {
    ...headers,
    "Content-Length": String(info.size),
    "X-Room-Design-Asset-Source": "stage-local",
  } });
}

export const GET = assetResponse;
export const HEAD = assetResponse;
