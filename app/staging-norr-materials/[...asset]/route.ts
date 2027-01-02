import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { norrStaticMaterialPattern } from "@/lib/norr-staging-materials.mjs";
import { readNorrStagingMaterial } from "@/lib/read-norr-staging-material";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ asset: string[] }> }) {
  if (process.env.ROOM_DESIGN_STAGE_NORR_MATERIALS !== "1") return new Response(null, { status: 404 });
  const path = (await params).asset.join("/");
  if (!norrStaticMaterialPattern.test(path)) return new Response(null, { status: 404 });
  const type = path.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const cacheControl = "public, max-age=3600";
  const remote = await readNorrStagingMaterial("static/" + path, type, cacheControl);
  if (remote) return remote;
  const bytes = await readFile(join(process.cwd(), ".next/static/room-design-planner", path)).catch(() => null);
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": type,
    "Cache-Control": cacheControl,
    "X-Room-Design-Asset-Source": "stage-local",
  } });
}
