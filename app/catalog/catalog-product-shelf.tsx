import ProductFavorite from "@/app/catalog/product-favorite";
import Link from "next/link";

export type ShelfProduct = {
  href: string;
  name: string;
  image: string;
  brand: string;
  article: string;
};

export default function CatalogProductShelf({ id, title, products, moreHref }: {
  id: string;
  title: string;
  products: ShelfProduct[];
  moreHref?: string;
}) {
  if (!products.length) return null;

  return (
    <section className="public-product-shelf" aria-labelledby={id}>
      <header className="public-product-shelf-heading">
        <h2 id={id}>{title}</h2>
        {moreHref && <Link href={moreHref} prefetch={false}>Вся коллекция <span aria-hidden="true">↗</span></Link>}
      </header>
      <ul className="public-product-shelf-list">
        {products.map(product => (
          <li key={product.href}>
            <ProductFavorite product={product} />
            <Link href={product.href} prefetch={false}>
              <img src={product.image} alt="" loading="lazy" />
              <span className="public-product-shelf-model">{product.name}</span>
              <small>{[product.brand, product.article].filter(Boolean).join(" · ")}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
