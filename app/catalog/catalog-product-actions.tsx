"use client";

import Link from "next/link";
import { useState } from "react";
import type { CabinetOrderProduct } from "@/lib/cabinet-order";
import { catalogTryOnHref } from "@/lib/catalog-try-on";
import { CabinetOrder } from "@/room-design-planner/cabinet-order";

export default function CatalogProductActions({ product, catalog, tryOnDisabled = false, room }: {
  product: CabinetOrderProduct;
  tryOnDisabled?: boolean;
  room?: string;
  catalog: { source: string; id: string; variant?: string; finishes?: string; image: string };
}) {
  const [ordering, setOrdering] = useState(false);

  return (
    <div className="public-product-actions">
      <button type="button" className="public-catalog-add" onClick={() => setOrdering(true)}>Заказать</button>
      {tryOnDisabled
        ? <button type="button" className="public-view-product" disabled>Примерить в интерьере · скоро</button>
        : <Link className="public-view-product" href={catalogTryOnHref({ ...catalog, room })} target="_blank" rel="noopener" prefetch={false}>
          Примерить в интерьере
        </Link>}

      {ordering && <CabinetOrder product={product} catalog={catalog} onClose={() => setOrdering(false)} />}
    </div>
  );
}
