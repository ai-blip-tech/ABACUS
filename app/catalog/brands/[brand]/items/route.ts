import { getBrandCatalog } from "@/lib/public-brand-catalog";

export async function GET(request: Request, { params }: { params: Promise<{ brand: string }> }) {
  const { brand } = await params;
  const filters = Object.fromEntries(new URL(request.url).searchParams);
  const catalog = await getBrandCatalog(brand, filters);
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (!catalog || catalog.about) return Response.json(null, { status: 404, headers });
  return Response.json(catalog.chunk, { headers });
}
