import {readCompleteStageMedia} from "@/lib/read-complete-stage-media";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { giovannettiAssetFromS3, giovannettiS3Enabled } from "@/lib/giovannetti-s3";

const types: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

async function photo(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!path.every(segment => /^[a-z0-9][a-z0-9_.-]*$/i.test(segment))) return new Response(null, { status: 404 });
  const type = types[path.at(-1)?.split(".").at(-1)?.toLowerCase() || ""];
  if (!type) return new Response(null, { status: 404 });
  const requested = request.method === "HEAD" ? "HEAD" : "GET";
  const staged = await readCompleteStageMedia(`catalog-brand-photos/giovannetti/${path.join("/")}`, type, "public, max-age=3600", requested === "HEAD");
  if (staged) return staged;
  if (giovannettiS3Enabled()) {
    try {
      return await giovannettiAssetFromS3(`catalog-brand-photos/giovannetti/${path.join("/")}`, type, requested);
    } catch {
      console.warn("[giovannetti-s3] catalog photo fallback");
    }
  }
  const file = join(process.cwd(), "public", "catalog-brand-photos", "giovannetti", ...path);
  const details = await stat(file).catch(() => null);
  if (!details?.isFile()) return new Response(null, { status: 404 });
  return new Response(requested === "HEAD" ? null : Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, {
    headers: { "Content-Type": type, "Content-Length": String(details.size), "Cache-Control": "public,max-age=3600" },
  });
}

export const GET = photo;
export const HEAD = photo;
