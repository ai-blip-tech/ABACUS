import { publicCatalogImageResponse } from "@/lib/public-catalog-image";
import { loadStudioCatalog } from "@/lib/studio-catalog";

export const runtime = "nodejs";

/** Public catalogue photo only. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 220) return Response.json({ error: "Укажите товар каталога." }, { status: 400 });
  try {
    const { products } = await loadStudioCatalog();
    const product = products.find(item => item.id === id);
    if (!product?.image) return Response.json({ error: "Товар не найден в каталоге." }, { status: 404 });
    return await publicCatalogImageResponse(product.image);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Не удалось подготовить фото каталога." }, { status: 502 });
  }
}
