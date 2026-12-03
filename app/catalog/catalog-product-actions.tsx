"use client";

import Link from "next/link";
import { useState } from "react";
import type { CabinetOrderProduct } from "@/lib/cabinet-order";
import { CATALOG_TRY_ON_QUERY_PARAMETER } from "@/lib/norr-product-handoff";
import { CabinetOrder } from "@/room-design-planner/cabinet-order";

export default function CatalogProductActions({ product, catalog }: {
  product: CabinetOrderProduct;
  catalog: { source: string; id: string; variant?: string; finishes?: string; image: string; studioId: string };
}) {
  const [ordering, setOrdering] = useState(false);
  const query = new URLSearchParams({ studioMode: "image", [CATALOG_TRY_ON_QUERY_PARAMETER]: catalog.studioId });
  if (catalog.source === "laudarte" || catalog.source === "united-alabaster" || catalog.source === "naturedesign") {
    if (catalog.variant) query.set("tryVariant", catalog.variant);
    if (catalog.finishes) query.set("tryFinishes", catalog.finishes);
  }

  return (
    <div className="public-product-actions">
      <button type="button" className="public-catalog-add" onClick={() => setOrdering(true)}>Заказать</button>
      <Link className="public-view-product" href={`/?${query}#студия`} target="_blank" rel="noopener" prefetch={false}>
        Примерить в интерьере
      </Link>
      {ordering && <CabinetOrder product={product} catalog={catalog} onClose={() => setOrdering(false)} />}
    </div>
  );
}
