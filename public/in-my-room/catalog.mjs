const referenceFields = ["source", "product", "variant", "finishes", "fabric", "article"];

export function catalogProductReturnUrl(value) {
  const url = new URL(value, location.origin);
  if (url.origin !== location.origin || !/^\/catalog\/products\/[a-z0-9-]+\/[a-zA-Z0-9._-]+$/.test(url.pathname)) {
    throw new Error("Open In My Room from the product page.");
  }
  return url;
}

export async function loadCatalogReference(search, { signal } = {}) {
  const failure = "The product preview could not be loaded. Open In My Room again from the product page.";
  const query = new URLSearchParams();
  for (const name of referenceFields) {
    const value = search.get(name);
    if (value) query.set(name, value);
  }

  const response = await fetch(`/api/catalog/room-reference?${query}`, { cache: "no-store", signal });
  if (!response.ok) throw new Error(failure);
  const { product, productPage } = await response.json();
  if (!product?.name || !product.image) throw new Error(failure);

  const returnUrl = catalogProductReturnUrl(productPage);
  const imageUrl = new URL(product.image, location.origin);
  if (imageUrl.origin !== location.origin) throw new Error(failure);
  const imageResponse = await fetch(imageUrl,{ signal });
  const mime = imageResponse.headers.get("Content-Type")?.split(";")[0];
  if (!imageResponse.ok || !["image/png", "image/jpeg", "image/webp"].includes(mime)) throw new Error(failure);
  const image = await imageResponse.blob();
  if (!image.size || image.size > 15 * 1024 * 1024) throw new Error(failure);
  return {
    product: { ...product, image },
    productPage: returnUrl.pathname + returnUrl.search,
    thumbnail: imageUrl.pathname + imageUrl.search,
  };
}
