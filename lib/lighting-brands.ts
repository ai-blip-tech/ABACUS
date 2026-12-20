export const lightingLabels = { flos: "Flos", artemide: "Artemide", vibia: "Vibia" };
export function isLightingBrand(source?: string): source is keyof typeof lightingLabels {
  return !!source && Object.hasOwn(lightingLabels, source);
}

export function lightingPriceOnRequest(source: string | undefined, price: number) {
  return isLightingBrand(source) && !price;
}
