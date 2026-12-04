import { catalogCollectionSiteMode, collectionPageNumber, editorialCatalogCollection } from "@/lib/editorial-catalog-collections";
import { editorialCollectionChunk, loadEditorialCollection } from "@/lib/editorial-catalog-source";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const collection = editorialCatalogCollection((await params).slug);
  const values = new URL(request.url).searchParams.getAll("page");
  const page = collectionPageNumber(values.length > 1 ? values : values[0]);
  if (!collection || !page || catalogCollectionSiteMode(request.headers.get("host")) === "disabled") {
    return Response.json(null, { status: 404, headers });
  }
  const { cards } = await loadEditorialCollection(collection);
  const chunk = editorialCollectionChunk(collection.slug, cards, page);
  return Response.json(chunk, { status: chunk ? 200 : 404, headers });
}
