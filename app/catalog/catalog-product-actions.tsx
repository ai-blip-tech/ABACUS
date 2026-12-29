"use client";

import Link from "next/link";
import ConfiguratorLink from "./configurator-link";
import { useState } from "react";
import type { CabinetOrderProduct } from "@/lib/cabinet-order";
import { catalogTryOnHref } from "@/lib/catalog-try-on";
import { CabinetOrder } from "@/room-design-planner/cabinet-order";

export default function CatalogProductActions({ product, catalog, porcelainConfigurator = false, room }: {
  product: CabinetOrderProduct;
  porcelainConfigurator?: boolean;
  room?: string;
  catalog: { source: string; id: string; variant?: string; finishes?: string; image: string };
}) {
  const [ordering, setOrdering] = useState(false);

  return (
    <div className="public-product-actions">
      <button type="button" className="public-catalog-add" onClick={() => setOrdering(true)}>Заказать</button>
      {porcelainConfigurator
        ? <ConfiguratorLink>Перейти в конфигуратор</ConfiguratorLink>
        : <Link className="public-view-product" href={catalogTryOnHref({ ...catalog, room })} target="_blank" rel="noopener" prefetch={false}>
          Примерить в интерьере
        </Link>}

      {ordering && <CabinetOrder product={product} catalog={catalog} onClose={() => setOrdering(false)} />}
    </div>
  );
}
