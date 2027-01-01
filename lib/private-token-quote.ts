export const MIN_PURCHASE_TOKENS = 30;
export const TOKEN_BASE_KOPECKS = 900;
export const TOKEN_DISCOUNT_TIERS = [
  { quantity: MIN_PURCHASE_TOKENS, discount: 0 },
  { quantity: 100, discount: 10 },
  { quantity: 500, discount: 15 },
  { quantity: 1000, discount: 20 },
] as const;

export function quotePrivateTokens(quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < MIN_PURCHASE_TOKENS ||
      !Number.isSafeInteger(quantity * TOKEN_BASE_KOPECKS)) {
    return null;
  }

  const tier = TOKEN_DISCOUNT_TIERS.findLast(tier => tier.quantity <= quantity);
  const discount = tier?.discount ?? 0;
  const unitKopecks = TOKEN_BASE_KOPECKS * (100 - discount) / 100;

  return {
    quantity,
    discount,
    unitKopecks,
    totalKopecks: quantity * unitKopecks,
    savingsKopecks: quantity * (TOKEN_BASE_KOPECKS - unitKopecks),
  };
}
