import { GetObjectCommand } from "@aws-sdk/client-s3";
import { norrMaterialPrefix } from "./norr-staging-materials.mjs";
import { stagingAssetStorage } from "./staging-factory-assets.mjs";

let storage: ReturnType<typeof stagingAssetStorage> | undefined;

export async function readNorrStagingMaterial(path: string, contentType: string, cacheControl: string) {
  if (process.env.ROOM_DESIGN_STAGE_NORR_MATERIALS !== "1") return null;
  try {
    const { bucket, client } = storage ??= stagingAssetStorage();
    const result = await client.send(new GetObjectCommand({
      Bucket: bucket, Key: norrMaterialPrefix + path,
    }), { abortSignal: AbortSignal.timeout(12_000) });
    return new Response(result.Body?.transformToWebStream() as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "X-Room-Design-Asset-Source": "s3-petersburg-stage",
      },
    });
  } catch {
    return null;
  }
}
