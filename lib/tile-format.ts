// Only the catalog filter is orientation-independent. Keep the product's drawing axes intact.
export function tileFormatKey(format: string) {
  const sides = format.trim().match(/^(\d+(?:[.,]\d+)?)\s*[xх×]\s*(\d+(?:[.,]\d+)?)$/i);
  if (!sides) return format;
  const a = Number(sides[1].replace(",", "."));
  const b = Number(sides[2].replace(",", "."));
  return Math.min(a, b) + "x" + Math.max(a, b);
}
