import type { LumenProduct } from "./lumen-center-catalog.ts";

export type LaudarteFinish = { id: string; label: string; image?: string; productImage?: string };
export type LaudarteFinishGroup = { id: string; label: string; options: LaudarteFinish[] };
export type LaudarteProduct = LumenProduct & { series: "Heritage" | "Masters"; finishGroups?: LaudarteFinishGroup[] };

export function laudarteCatalogEnabled() {
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_LAUDARTE_ENABLED === "1"
    : process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_LAUDARTE_PREVIEW === "1";
}

export function isLaudarteCatalogImage(source: string) {
  return /^\/catalog-brand-photos\/laudarte\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(source);
}

export function laudarteFinishes(product: Pick<LaudarteProduct, "finishGroups">, value: string) {
  const selections = new Map(new URLSearchParams(value.slice(0, 2000)));
  const selected = (product.finishGroups ?? []).flatMap(group => {
    const option = group.options.find(item => item.id === selections.get(group.id));
    return option ? [{ group, option }] : [];
  });
  return {
    selected,
    query: new URLSearchParams(selected.map(({ group, option }) => [group.id, option.id])).toString(),
    label: selected.map(({ group, option }) => `${group.label}: ${option.label}`).join(" · "),
    image: selected.find(({ option }) => option.productImage)?.option.productImage,
  };
}
