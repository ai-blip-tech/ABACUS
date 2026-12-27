import ProductFavorite from "@/app/catalog/product-favorite";
import SiteNavigation from "@/app/site-navigation";
import { ceramicProductDesigner } from "@/lib/ceramic-brands";
import { ceramicProductPhotos } from "@/lib/ceramic-factory-photos";
import type { FurnitureCatalogProduct } from "@/lib/furniture-catalog";
import { publicBrandHref, publicBrandSlug, publicProductHref, safeCatalogReturn } from "@/lib/public-catalog";
import { ceramicProductDetails, loadCeramicBrandCatalog } from "@/lib/public-ceramic-catalog";
import { publicCollectionProducts, publicProductCollection } from "@/lib/public-product-collection";
import Link from "next/link";
import CatalogProductActions from "./catalog-product-actions";
import CatalogProductShelf from "./catalog-product-shelf";
import ProductFactoryPhotos from "./product-factory-photos";
import ProductPhotoSlider from "./product-photo-slider";
import RecentlyViewedProducts from "./recently-viewed-products";

const publicParameters = [
  "Артикул производителя", "Дизайн", "Цвет", "Форма", "Страна производства", "Сопротивление скольжению",
  "Кол-во плитки в упаковке, шт.", "м2 в упаковке", "Вес коробки (кг)",
];

function shelfItem(product: FurnitureCatalogProduct) {
  return { href: publicProductHref(product), name: product.name, image: product.image, brand: product.brand, article: product.article };
}

export default async function CeramicProduct({ product, from }: { product: FurnitureCatalogProduct; from?: string }) {
  const { dimensions, priceLabel, finish, parameter } = ceramicProductDetails(product);
  const brandHref = publicBrandHref(product.brand);
  const tiles = await loadCeramicBrandCatalog(publicBrandSlug(product.brand));
  const collection = publicCollectionProducts(product, tiles);
  const designer = ceramicProductDesigner(product);
  const photos = ceramicProductPhotos(product);
  const details = [
    ["Бренд", product.brand], ["Коллекция", publicProductCollection(product)?.name],
    ["Тип", product.subtype], ["Формат", dimensions], ["Поверхность", finish],
    ...publicParameters.map(name => [name === "м2 в упаковке" ? "м² в упаковке" : name, parameter(name)]),
  ].filter(([, value]) => value && value !== "Неизвестное свойство");
  const current = shelfItem(product);

  return (
    <main className="public-catalog-shell">
      <SiteNavigation section="brands" />
      <nav className="public-product-breadcrumb" aria-label="Хлебные крошки">
        <Link href={safeCatalogReturn(from, product.brand)}>← Товары {product.brand}</Link>
      </nav>
      <section className="public-product-detail">
        <div className="public-product-media">
          <ProductFavorite detail product={current} />
          <ProductPhotoSlider photos={photos.primary} name={product.name} />
          {photos.interiors.length > 0 && (
            <section id="factory-photos" className="public-product-photos">
              <h2>Фотографии от {product.brand}</h2>
              <p>
                {photos.collection
                  ? <>Коллекция {photos.collection} в интерьере. Цвет и формат на отдельных фото могут отличаться от выбранного артикула.</>
                  : "Фотографии плитки в интерьере."}
                {photos.source && <> <a href={photos.source} target="_blank" rel="noreferrer">Источник фотографий ↗</a></>}
              </p>
              <ProductFactoryPhotos name={photos.collection ?? product.name} photos={photos.interiors} manufacturer={product.brand} />
            </section>
          )}
        </div>
        <article>
          <small><Link className="public-product-brand-link" href={brandHref}>{product.brand}</Link></small>
          <h1>{product.name}</h1>
          <p>Арт. <b>{product.article}</b></p>
          <strong>{priceLabel}</strong>
          <span className={product.available ? "available" : "order"}>{product.available ? "В наличии" : "Под заказ"}</span>
          <CatalogProductActions
            product={{ name: product.name, brand: product.brand, article: product.article, dimensions, finish, construction: "", price: priceLabel }}
            catalog={{ source: product.source, id: product.sourceId, image: product.image }}
            tryOnDisabled
          />
          <dl>
            {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            {designer && <div><dt>Дизайнер коллекции</dt><dd><Link className="public-product-spec-link" href={designer.href}>{designer.name}</Link></dd></div>}
          </dl>
          {product.description && <div className="public-product-description"><h2>Описание</h2><p>{product.description}</p></div>}
        </article>
      </section>
      {collection && <CatalogProductShelf id="product-collection" title={`Другие товары коллекции ${collection.name}`}
        products={collection.products.slice(0, 12).map(shelfItem)}
        moreHref={collection.products.length > 12 ? `${brandHref}?${new URLSearchParams({ collection: collection.key })}` : undefined}
      />}
      <RecentlyViewedProducts current={current} />
    </main>
  );
}
