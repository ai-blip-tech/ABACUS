import block from "./lighting-block-brands.json" with { type: "json" };

export const lightingBlock = block;
const blockLabels = Object.fromEntries(Object.entries(block).map(([key, value]) => [key, value.label])) as Record<keyof typeof block, string>;
export type LightingBrand = keyof typeof lightingLabels;
export const lightingLabels = { ...blockLabels, flos: "Flos", artemide: "Artemide", vibia: "Vibia" };
export function isLightingBrand(source?: string): source is keyof typeof lightingLabels {
  return !!source && Object.hasOwn(lightingLabels, source);
}

export function lightingPriceOnRequest(source: string | undefined, price: number) {
  return isLightingBrand(source) && !price;
}
