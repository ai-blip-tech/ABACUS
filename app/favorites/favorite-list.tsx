"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProductFavorite, { useCatalogFavorites } from "../catalog/product-favorite";
import { photoBlob, readConfigurations, type Configuration } from "./configurations";

function ConfigurationCard({ item }: { item: Configuration }) {
  const [src, setSrc] = useState<string>();
  const photo = item.photos.front;
  useEffect(() => {
    const url = URL.createObjectURL(photoBlob(photo));
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const code = item.table?.factoryCode || item.table?.article || item.table?.support?.article ||
    item.modules.map(m => m.article).filter(Boolean).join(" + ");
  const { width, depth, height } = item.size;
  return <li>
    <div className="favorite-photo">{src && <img src={src} alt={item.name} />}</div>
    <h3>{item.name}</h3>
    {code && <p>{code}</p>}
    {!!width && !!depth && !!height && <p>{width} × {depth} × {height} мм</p>}
    {item.price && <strong>{item.price}</strong>}
  </li>;
}

export default function FavoriteList() {
  const products = useCatalogFavorites();
  const [configs, setConfigs] = useState<Configuration[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = 0;
    const refresh = async () => {
      const id = ++current;
      try {
        const items = await readConfigurations();
        if (current === id) { setConfigs(items); setFailed(false); }
      } catch { if (current === id) setFailed(true); }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      current++;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  return <>
    {!!products.length && <section>
      <h2>Из каталога <span>{products.length}</span></h2>
      <ul>{products.map(product => <li key={product.href}>
        <ProductFavorite product={product} />
        <Link href={product.href} prefetch={false}>
          <div className="favorite-photo">{product.image && <img src={product.image} alt="" loading="lazy" />}</div>
          <h3>{product.name}</h3>
          <p>{[product.brand, product.article].filter(Boolean).join(" · ")}</p>
        </Link>
      </li>)}</ul>
    </section>}
    {failed && <p role="alert">Не удалось загрузить избранное конфигуратора.</p>}
    {!failed && !configs && <p role="status">Загружаем избранное…</p>}
    {!!configs?.length && <section>
      <h2>Из конфигуратора <span>{configs.length}</span></h2>
      <p>Эти товары входят в коммерческое предложение. Изменить его состав можно в избранном конфигуратора.</p>
      <ul>{configs.map(item => <ConfigurationCard key={item.scope + item.fingerprint} item={item} />)}</ul>
    </section>}
    {!products.length && configs?.length === 0 && <p>Нажмите на сердечко в каталоге или конфигураторе, чтобы сохранить товар здесь.</p>}
    {(products.length > 0 || !!configs?.length) && <a className="favorite-specification" href="/favorites/specification" target="_blank" rel="noopener">Спецификация</a>}
  </>;
}
