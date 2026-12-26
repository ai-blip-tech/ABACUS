import { catalogArticleKey } from "@/lib/catalog-search";
import { publicCatalogImageResponse } from "@/lib/public-catalog-image";
import { publicProductHref } from "@/lib/public-catalog";
import { publicFurnitureType } from "@/lib/public-furniture-taxonomy";
import type { FurnitureCatalogSource } from "@/lib/furniture-catalog";
import { catalogDetailFinishes, loadPublicProductDetail } from "@/lib/public-product-detail";

export const runtime = "nodejs";

const sources = new Set<string>([
  "andtradition", "101-copenhagen", "acf", "a-emotional-light", "aiardini", "album", "a-n-d", "and-costa", "anna-lari", "arizzi",
  "flos", "artemide", "vibia", "norrmobler", "leve-home", "lumen-center", "laudarte", "united-alabaster", "naturedesign", "calia-italia", "saloni", "giovannetti", "wendelbo",
] satisfies FurnitureCatalogSource[]);

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const source = query.get("source") ?? "";
  const id = query.get("product") ?? "";
  let variant = query.get("variant") ?? undefined;
  const article = query.get("article") ?? "";
  const fabric = query.get("fabric") ?? undefined;
  const requestedFinishes = query.get("finishes") ?? "";
  if (!sources.has(source) || !/^[a-z\d._-]{1,140}$/i.test(id) || (variant?.length ?? 0) > 200 || article.length > 100
      || (fabric?.length ?? 0) > 200 || requestedFinishes.length > 800) {
    return Response.json({ error: "Не указан товар для примерки." }, { status: 400 });
  }

  try {
    let product = await loadPublicProductDetail(source, id, variant, fabric);
    if (!product || product.ceramic) return Response.json({ error: "Товар не найден в каталоге мебели." }, { status: 404 });

    if (article && !variant && catalogArticleKey(product.article) !== catalogArticleKey(article)) {
      const { variants } = product;
      const options = ("configurations" in variants && variants.configurations) || [];
      const match = options.find(option => option.article && catalogArticleKey(option.article) === catalogArticleKey(article));
      const selected = match && new URL(match.href, request.url);
      variant = selected ? selected.searchParams.get("variant") ?? undefined : undefined;
      if (variant) {
        const matched = await loadPublicProductDetail(source, id, variant, fabric);
        if (matched && !matched.ceramic) product = matched;
        else variant = undefined;
      }
    }

    if (query.get("options") === "1") {
      const { variants } = product;
      const configurations = ("configurations" in variants && variants.configurations) || [];
      const options = new Map<string, { href: string; label: string; article: string }>();
      for (const candidate of [variants.current, ...configurations, ...variants.sizes, ...variants.finishes]) {
        if (("disabled" in candidate && candidate.disabled) || options.has(candidate.href)) continue;
        const url = new URL(candidate.href, request.url);
        if (!/^\/catalog\/products\/[a-z0-9-]+\/[a-zA-Z0-9._-]+$/.test(url.pathname)) continue;
        options.set(candidate.href, {
          href: url.pathname + url.search,
          article: "article" in candidate && typeof candidate.article === "string" ? candidate.article : "",
          label: [...new Set([candidate.dimensions, candidate.finish, "article" in candidate ? candidate.article : ""].filter(Boolean))].join(" · "),
        });
      }
      return Response.json({ options: [...options.values()] }, { headers: { "Cache-Control": "no-store" } });
    }

    const finishes = catalogDetailFinishes(product, requestedFinishes);
    const photo = finishes?.image || product.selection?.image || product.image;
    if (!photo) return Response.json({ error: "У товара нет изображения для примерки." }, { status: 404 });

    if (query.get("image") === "1") return await publicCatalogImageResponse(photo, 15 * 1024 * 1024);

    const returnParams = new URLSearchParams();
    const current = new URL(product.variants.current.href, "https://roomdesign.com.ru");
    const currentVariant = current.searchParams.get("variant");
    if (currentVariant) returnParams.set("variant", currentVariant);
    if (fabric) returnParams.set("fabric", fabric);
    if (finishes?.query) returnParams.set("finishes", finishes.query);
    const pathname = publicProductHref(product.card);
    const productPage = returnParams.size ? `${pathname}?${returnParams}` : pathname;

    const imageParams = new URLSearchParams({ source, product: id, image: "1" });
    if (variant) imageParams.set("variant", variant);
    if (fabric) imageParams.set("fabric", fabric);
    if (finishes?.query) imageParams.set("finishes", finishes.query);
    const image = photo.startsWith("/") && !photo.startsWith("//")
      ? photo : `/api/catalog/room-reference?${imageParams}`;

    const dimensions = product.selection?.dimensionsMm;
    const factory = product.variant?.dimensionsMm;
    const wendelboModule = product.source === "wendelbo" && product.priceUnit === "модуль";
    const size = wendelboModule ? { width: null, depth: null, height: null } : product.selection
      ? { width: dimensions?.width ?? null, depth: dimensions?.depth ?? null, height: dimensions?.height ?? null }
      : { width: factory?.[0] ?? product.widthMm, depth: factory?.[1] ?? product.depthMm, height: factory?.[2] ?? product.heightMm };
    const description = [product.brand, product.variants.current.dimensions, product.variants.current.finish, fabric, finishes?.label,
      wendelboModule ? "Фото композиции из коллекции" : undefined]
      .filter(Boolean).join(" · ");

    return Response.json({ productPage, product: { name: product.name, image, size, description,
      catalogType: publicFurnitureType(product.card), category: product.category, subtype: product.subtype } },
      { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Не удалось подготовить товар для In My Room." }, { status: 502 });
  }
}
