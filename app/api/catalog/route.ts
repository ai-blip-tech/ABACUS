import { tileFormatKey } from "@/lib/tile-format";
import { lightingCard, isLightingBrand } from "@/lib/lighting-source";
import {tileDesigns,matchesTileDesign,prioritizeRecent} from '@/lib/tile-design';
import {floorTileFromProduct} from "@/lib/floor-tile-product";
import { catalogHasModel3D, catalogModelUrl } from "@/lib/catalog-model3d";
import { matchesCatalogType } from "@/lib/catalog-filter";
import { publicFurnitureSubtype, publicFurnitureType } from "@/lib/public-furniture-taxonomy";
import { mixCatalogBrands } from "@/lib/catalog-brand-order";
import { FURNITURE_CATALOG_SOURCES, loadFurnitureCatalog } from "@/lib/furniture-catalog";
import { loadPublicCeramicCatalog } from "@/lib/public-ceramic-catalog";
import { ceramicFacetValues, collectCeramicFacets, matchesCeramicFacets } from "@/lib/public-ceramic-facets";
import {loadSurfaceCatalog,surfaceCatalogNotice} from "@/lib/surface-catalog";
import { loadStudioCatalog } from "@/lib/studio-catalog";
import { matchesCatalogSearch, matchesCatalogProductSearch, catalogDiscount } from "@/lib/catalog-search";
import { matchesCatalogFeature } from "@/lib/catalog-features";
import { furnitureCatalogNavigation, matchesFurnitureBrand, matchesCatalogColor } from "@/lib/furniture-catalog-navigation";
import { compareCatalogPriceAvailability, compareCatalogNames, furnitureCatalogPageSize, catalogAlphabeticalSort } from "@/lib/furniture-catalog-options";
import { catalogResponseProduct, loadPublicFurnitureSnapshot, preparePublicFurnitureProducts, readPublicFurnitureFirstPage } from "@/lib/public-furniture-catalog-snapshot";
import { mergeFugaCatalogCards } from "@/lib/fuga-catalog-groups";
import { laudarteProduct, laudarteRetailQuote, loadLaudarteCatalogProduct } from "@/lib/laudarte-source";
import { loadCaliaItaliaSelection } from "@/lib/calia-italia-source";
import { loadCattelanSelection } from "@/lib/cattelan-italia-source";
import { loadWendelboSelection } from "@/lib/wendelbo-source";
import { loadGiovannettiSelection } from "@/lib/giovannetti-source";
import { loadNaturedesignSelection } from "@/lib/naturedesign-source";
import { loadSaloniProduct } from "@/lib/saloni-source";
import { loadUnitedAlabasterCatalogProduct, unitedAlabasterProduct, unitedAlabasterRetailQuote } from "@/lib/united-alabaster-source";
import { applyPreviewCatalogRetail, previewCatalogSelectionPrice } from "@/lib/preview-catalog-retail";
import { laudarteFinishes } from "@/lib/laudarte-catalog";
const normalize = (value = "") => value.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const scope = search.get("scope");
  const ids = new Set((search.get("ids") || "").split(",").map((id) => id.trim()).filter(Boolean));
  const type = search.get("type") || "sofa";
  const query = normalize(search.get("q") || "");
  const productSearchOnly = search.get("searchBy") === "product";
  const matchQuery = productSearchOnly ? matchesCatalogProductSearch : matchesCatalogSearch;
  const subtype = normalize(search.get("subtype") || "");
  const selectedSources = new Set((search.get("brands") || search.get("brand") || "").split(",").map(normalize).filter(Boolean));
  const availableOnly = search.get("available") === "1";
  const minPrice = Math.max(0, Number(search.get("minPrice")) || 0);
  const maxPrice = Math.max(0, Number(search.get("maxPrice")) || 0);
  const color = normalize(search.get("color") || "");
  const covering=search.get("covering")==="1";
  const designs=covering?search.getAll("designs").filter(Boolean):[];
  const colors=covering?search.getAll("colors").map(normalize).filter(Boolean):[];
  const formats=new Set(covering?search.getAll("formats").filter(Boolean).map(tileFormatKey):[]);
  if(covering&&search.get("format"))formats.add(tileFormatKey(search.get("format")!));
  const lockedFormat = covering && search.get("lockOrientation") === "1" ? search.get("format") : null;
  if(covering&&search.get("minPrice")&&search.get("maxPrice")&&minPrice>maxPrice)return Response.json({error:"Минимальная цена не должна превышать максимальную."},{status:400});
  const recliner=search.get("recliner")||"";
  const sleeper=search.get("sleeper")||"";
  const ottoman=search.get("ottoman")||"";
  const material = normalize(search.get("material") || "");
  const widthMinMm = Math.max(0, Number(search.get("widthMinMm")) || 0);
  const widthMaxMm = Math.max(0, Number(search.get("widthMaxMm")) || 0);
  const depthMinMm = Math.max(0, Number(search.get("depthMinMm")) || 0);
  const depthMaxMm = Math.max(0, Number(search.get("depthMaxMm")) || 0);
  const heightMinMm = Math.max(0, Number(search.get("heightMinMm")) || 0);
  const heightMaxMm = Math.max(0, Number(search.get("heightMaxMm")) || 0);
  const publicCeramic = scope === "surfaces" && type === "porcelain" && search.get("publicBrowse") === "1";
  const publicBrowse = scope === "furniture" || (scope === "surfaces" && search.get("publicBrowse") === "1");
  const ceramicFilters = {
    tileTypes: search.getAll("tileTypes"), finishes: search.getAll("finishes"),
    thicknesses: search.getAll("thicknesses"),
  };
  const sort = search.get("sort") ?? (covering && !publicBrowse ? "price_asc" : "");
  const page = Math.max(1, Number(search.get("page")) || 1);
  const limit = Math.min(30, Math.max(6, Number(search.get("limit")) || 18));
  const directId = ids.size === 1 ? /^(flos|artemide|vibia|andtradition|101-copenhagen|acf|a-emotional-light|aiardini|album|a-n-d|and-costa|anna-lari|arizzi|laudarte|united-alabaster|naturedesign|calia-italia|saloni|giovannetti|wendelbo|cattelan-italia):([a-z0-9-]+)$/.exec([...ids][0]) : null;
  const usePublicSnapshot = scope === "furniture" && !ids.size && !covering;
  const loadDirectProduct = directId && isLightingBrand(directId[1])
    ? (id: string) => lightingCard(directId[1], id, search.get("variant"))
    : directId?.[1] === "cattelan-italia"
    ? async (id: string) => (await loadCattelanSelection(id, search.get("variant") ?? undefined))?.product ?? null
    : directId?.[1] === "wendelbo"
    ? async (id: string) => (await loadWendelboSelection(id, search.get("variant") ?? undefined))?.product ?? null
    : directId?.[1] === "giovannetti"
    ? async (id: string) => (await loadGiovannettiSelection(id, search.get("variant") ?? undefined))?.product ?? null
    : directId?.[1] === "naturedesign"
    ? async (id: string) => (await loadNaturedesignSelection(id, search.get("variant") ?? undefined))?.product ?? null
    : directId?.[1] === "calia-italia"
    ? async (id: string) => (await loadCaliaItaliaSelection(id, search.get("variant") ?? undefined))?.product ?? null
    : directId?.[1] === "saloni" ? async (id: string) => loadSaloniProduct(id)
    : directId?.[1] === "united-alabaster" ? loadUnitedAlabasterCatalogProduct : loadLaudarteCatalogProduct;

  try {
    if (usePublicSnapshot && type === "all" && page === 1 && limit === furnitureCatalogPageSize && !sort
      && [...search.keys()].every(key => ["scope", "type", "page", "limit", "sort"].includes(key))) {
      const firstPage = await readPublicFurnitureFirstPage();
      if (firstPage) return Response.json(firstPage);
    }
    const catalog = await (usePublicSnapshot
      ? loadPublicFurnitureSnapshot()
      : directId && scope !== "surfaces"
      ? loadDirectProduct(directId[2]).then(product => ({ products: product ? [product] : [], unavailableSources: [] }))
      : scope === "furniture"
      ? loadFurnitureCatalog()
      : publicCeramic ? loadPublicCeramicCatalog().then(products => ({ products, unavailableSources: [] }))
      : (scope === "surfaces" || (type === "porcelain" && !query && !ids.size))
        ? loadSurfaceCatalog().then(products => ({ products, unavailableSources: [] }))
        : loadStudioCatalog());
    const { products:sourceProducts, unavailableSources } = catalog;
    const selectedVariant = ids.size === 1 && (search.has("variant") || search.has("fabric"));
    const preparedProducts = scope === "furniture" && !usePublicSnapshot
      ? await preparePublicFurnitureProducts(sourceProducts) : sourceProducts;
    const loadedProducts = usePublicSnapshot || selectedVariant ? preparedProducts : await applyPreviewCatalogRetail(preparedProducts);
    const products=search.get("covering")==="1"?loadedProducts.map(p=>{if(!matchesCatalogType(p,'porcelain',p._trail||''))return p;try{const tile=floorTileFromProduct(p);return{...p,catalogImage:p.image,widthMm:tile.widthMm,depthMm:tile.heightMm,heightMm:tile.thicknessMm||null,price:tile.price||0,oldPrice:0};}catch{return p;}}):loadedProducts;
    const allTypes = scope === "furniture" && type === "all";
    const navigation = furnitureCatalogNavigation(scope === "furniture" && !query ? mergeFugaCatalogCards(products) : products,{type:scope === "furniture" ? undefined : type,brands:selectedSources,query,publicFurniture:scope === "furniture"});
    // Facets describe the full available assortment, independent of pagination or active filters.
    const tileFormats=covering?[...new Set(products.filter(p=>matchesCatalogType(p,'porcelain',p._trail||'')&&p.widthMm&&p.depthMm).map(p=>tileFormatKey(`${p.widthMm}x${p.depthMm}`)))].sort((a,b)=>Number(a.split('x')[0])-Number(b.split('x')[0])||Number(a.split('x')[1])-Number(b.split('x')[1])):[];
    const tileDesignOptions=covering?[...new Set(products.filter(p=>matchesCatalogType(p,'porcelain',p._trail||'')).flatMap(tileDesigns))].sort((a,b)=>a.localeCompare(b,'ru')):[];
    const ceramicFacets = publicCeramic ? collectCeramicFacets(products.map(ceramicFacetValues)) : undefined;
    if (publicCeramic) {
      navigation.categoryColors.porcelain = [...new Set(products.map(product => product.color.trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "ru"));
    }
    let matched = products.filter((product) => {
      if (search.get("model3d") === "1" && !catalogHasModel3D(product)) return false;
      if (ids.size) return ids.has(product.id) || (product.source === "norrmobler" && ids.has(product.sourceId));
      if (query) {
        if (!matchQuery(product, query)) return false;
        // The public global search can span categories. The room picker keeps its active filters.
        if (!productSearchOnly && !covering && !publicCeramic) return true;
      }
      if (!matchesFurnitureBrand(product, selectedSources)) return false;
      if (!allTypes && (scope === "furniture" ? publicFurnitureType(product) !== type
        : !matchesCatalogType(product, type, product._trail || ""))) return false;
      if (availableOnly && !product.available) return false;
      if (minPrice && (!product.price || product.price < minPrice)) return false;
      if (maxPrice && (!product.price || product.price > maxPrice)) return false;
      if(covering&&search.get("maxPrice")==="0"&&product.price>0)return false;
      if (subtype && normalize(product.subtype) !== subtype &&
          (scope !== "furniture" || normalize(publicFurnitureSubtype(product, type)) !== subtype)) return false;
      if (colors.length?!colors.some(value=>matchesCatalogColor(product,value)):!matchesCatalogColor(product,color)) return false;
      if(!matchesTileDesign(product,designs))return false;
      if (publicCeramic && !matchesCeramicFacets(ceramicFilters, product)) return false;
      if (formats.size) {
        const format = `${product.widthMm}x${product.depthMm}`;
        if (lockedFormat ? format !== lockedFormat : !formats.has(tileFormatKey(format))) return false;
      }
      if ((type==="sofa"||type==="armchair")&&(!matchesCatalogFeature(product,"recliner",recliner)||!matchesCatalogFeature(product,"sleeper",sleeper))) return false;
      if (type==="sofa"&&!matchesCatalogFeature(product,"ottoman",ottoman)) return false;
      if (material && !normalize(`${product.material} ${product.parameters.filter((item) => /материал|ткань/i.test(item.name)).map((item) => item.value).join(" ")}`).includes(material)) return false;
      if (widthMinMm && (!product.widthMm || product.widthMm < widthMinMm)) return false;
      if (widthMaxMm && (!product.widthMm || product.widthMm > widthMaxMm)) return false;
      if (depthMinMm && (!product.depthMm || product.depthMm < depthMinMm)) return false;
      if (depthMaxMm && (!product.depthMm || product.depthMm > depthMaxMm)) return false;
      if (heightMinMm && (!product.heightMm || product.heightMm < heightMinMm)) return false;
      if (heightMaxMm && (!product.heightMm || product.heightMm > heightMaxMm)) return false;
      return true;
    });
    if(scope === "furniture" && !ids.size) matched = mergeFugaCatalogCards(matched);
    if (sort === catalogAlphabeticalSort) matched.sort(compareCatalogNames);
    if(sort==="model3d_first")matched.sort((a,b)=>Number(Boolean(catalogModelUrl(b)))*2+Number(catalogHasModel3D(b))-Number(Boolean(catalogModelUrl(a)))*2-Number(catalogHasModel3D(a)));
    if (sort === "price_asc") matched.sort((left, right) => (left.price || Number.POSITIVE_INFINITY) - (right.price || Number.POSITIVE_INFINITY));
    if (sort === "price_desc") matched.sort((left, right) => (right.price || 0) - (left.price || 0));
    if (sort === "discount_desc") matched.sort((left,right)=>catalogDiscount(right)-catalogDiscount(left));
    const hasSurfaceFilter=query||selectedSources.size||availableOnly||colors.length||formats.size||designs.length||minPrice||search.has("maxPrice")||widthMinMm||widthMaxMm||subtype||color||material||depthMinMm||depthMaxMm||heightMinMm||heightMaxMm;
    if(covering&&!publicBrowse&&!hasSurfaceFilter)matched=prioritizeRecent(matched,(search.get("recent")||"").split(",").filter(Boolean));
    if (publicBrowse && !ids.size) matched = mixCatalogBrands(matched.sort(compareCatalogPriceAvailability), Boolean(sort));
    const subtypes = navigation.categorySubtypes[type] || [];
    const start = (page - 1) * limit;
    let selectedProducts = ids.size ? matched.slice(0, 100) : matched.slice(start, start + limit);
    if (ids.size === 1 && (selectedProducts[0]?.source === "laudarte" || selectedProducts[0]?.source === "united-alabaster") && (search.has("variant") || search.has("finishes"))) {
      const base = selectedProducts[0];
      const unitedAlabaster = base.source === "united-alabaster";
      const item = unitedAlabaster ? unitedAlabasterProduct(base.sourceId) : laudarteProduct(base.sourceId);
      const variant = item?.variants.find(option => option.sku === (search.get("variant") ?? item.variants[0].sku));
      if (!item || !variant) return Response.json({ error: "Эта комплектация недоступна." }, { status: 404 });
      const finishes = laudarteFinishes(item, search.get("finishes") ?? "");
      const image = finishes.image || variant.image || base.image;
      const quote = finishes.query ? undefined : await (unitedAlabaster ? unitedAlabasterRetailQuote : laudarteRetailQuote)(variant.sku);
      const publishedPrice = finishes.query ? undefined : await previewCatalogSelectionPrice(base, {
        variant: variant.sku === item.variants[0].sku ? undefined : variant.sku,
      });
      const mainPhotos = unitedAlabaster && variant.image ? base.images.filter(photo => photo !== base.image) : base.images;
      selectedProducts = [{ ...base, article: variant.article ?? variant.sku, image, images: [...new Set([image, ...mainPhotos])],
        price: publishedPrice ?? quote?.rubles ?? 0, color: [variant.finish, finishes.label].filter(Boolean).join(" · "),
        widthMm: variant.dimensionsMm ? variant.dimensionsMm.width : base.widthMm,
        depthMm: variant.dimensionsMm ? variant.dimensionsMm.depth : base.depthMm,
        heightMm: variant.dimensionsMm ? variant.dimensionsMm.height : base.heightMm, parameters: variant.specs }];
    } else if (selectedVariant && selectedProducts[0]) {
      const base = selectedProducts[0];
      const price = await previewCatalogSelectionPrice(base, {
        variant: search.get("variant") ?? undefined,
        fabric: search.get("fabric") ?? undefined,
      });
      if (price !== undefined) selectedProducts = [{ ...base, price }];
    }
    if ((directId?.[1] === "naturedesign" || directId?.[1] === "calia-italia" || directId?.[1] === "giovannetti" || directId?.[1] === "wendelbo" || directId?.[1] === "cattelan-italia") && (!sourceProducts.length || search.has("finishes"))) {
      return Response.json({ error: "Эта комплектация недоступна." }, { status: 404 });
    }
    const pageProducts = selectedProducts.map(catalogResponseProduct);
    return Response.json({
      products: pageProducts, tileFormats, tileDesigns:tileDesignOptions, ceramicFacets, total: matched.length, page, limit, subtypes, ...navigation,
      brands: (scope === "furniture" ? FURNITURE_CATALOG_SOURCES : [...FURNITURE_CATALOG_SOURCES, {id:"gomoon",name:"GoMoon"}]).map(({ id, name }) => ({ id, name, available: !unavailableSources.includes(id) })),
      unavailableSources, catalogNotice:scope === "furniture"
        ? ("catalogNotice" in catalog ? catalog.catalogNotice : "") : surfaceCatalogNotice(),
    });
  } catch {
    return Response.json({ error: "Каталог временно недоступен. Попробуйте ещё раз." }, { status: 502 });
  }
}
